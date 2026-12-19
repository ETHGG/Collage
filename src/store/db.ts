import type { Project } from '../model/types.ts';

let opened: Promise<IDBDatabase> | undefined;

function db() {
  return (opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('collage', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('projects', { keyPath: 'id' });
      req.result.createObjectStore('blobs');
    };
    req.onsuccess = () => {
      // iOS trennt die Verbindung gelegentlich im Hintergrund
      req.result.onclose = req.result.onversionchange = () => {
        req.result.close();
        opened = undefined;
      };
      resolve(req.result);
    };
    req.onerror = () => {
      opened = undefined;
      reject(req.error);
    };
  }));
}

async function run<T>(store: 'projects' | 'blobs', mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  try {
    return await once(store, mode, fn);
  } catch {
    opened = undefined;
    return once(store, mode, fn);
  }
}

async function once<T>(store: 'projects' | 'blobs', mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise<T>((resolve, reject) => {
    const tx = d.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export type BlobKind = 'orig' | 'prev' | 'thumb';
const key = (id: string, kind: BlobKind) => `${id}:${kind}`;

// Safari verliert Blobs in IndexedDB gelegentlich; ArrayBuffer mit Typ ist verlässlich.
interface Stored { buf: ArrayBuffer; type: string }

export async function putBlob(id: string, kind: BlobKind, blob: Blob) {
  const value: Stored = { buf: await blob.arrayBuffer(), type: blob.type };
  await run('blobs', 'readwrite', (s) => s.put(value, key(id, kind)));
}

export async function getBlob(id: string, kind: BlobKind): Promise<Blob | undefined> {
  const v = await run<Stored | undefined>('blobs', 'readonly', (s) => s.get(key(id, kind)));
  return v && new Blob([v.buf], { type: v.type });
}

export async function listProjects(): Promise<Project[]> {
  const all = await run<Project[]>('projects', 'readonly', (s) => s.getAll());
  return all.sort((a, b) => b.updated - a.updated);
}

export const getProject = (id: string) => run<Project | undefined>('projects', 'readonly', (s) => s.get(id));
export const saveProject = (p: Project) => run('projects', 'readwrite', (s) => s.put(p));

/** Entfernt Fotos, die kein Projekt mehr braucht. */
async function collectGarbage() {
  const projects = await listProjects();
  const used = new Set(projects.flatMap((p) => [p.id, ...p.photos.map((x) => x.id)]));
  const keys = await run<IDBValidKey[]>('blobs', 'readonly', (s) => s.getAllKeys());
  for (const k of keys) if (!used.has(String(k).split(':')[0]!)) await run('blobs', 'readwrite', (s) => s.delete(k));
}

export async function deleteProject(id: string) {
  await run('projects', 'readwrite', (s) => s.delete(id));
  await collectGarbage();
}
