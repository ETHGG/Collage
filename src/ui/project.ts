import { adapt, generate, reshuffle } from '../layout/generate.ts';
import { layoutRects, leaves, mapLeaves, uid } from '../layout/tree.ts';
import { defaultLook, newAdjust, type Format, type Node, type PhotoInfo, type Project, type Style } from '../model/types.ts';
import { Previews } from '../media/cache.ts';
import { canvas, free, toBlob } from '../media/import.ts';
import { drawProject, FONTS } from '../render/draw.ts';
import { putBlob } from '../store/db.ts';

/** Arbeitsgröße für die Layoutrechnung im jeweiligen Format. */
export const dims = (f: Format) => ({ w: 1000, h: (1000 * f.h) / f.w });

export const options = (p: Project, seed = p.seed, style: Style = p.style) => ({ ...dims(p.format), style, seed, gap: p.look.gap, margin: p.look.margin });

export const newSeed = () => Math.floor(Math.random() * 2 ** 31);

function withAdjust(tree: Node, from: Node) {
  const map = new Map(leaves(from).map((l) => [l.photo, l.adjust]));
  return mapLeaves(tree, (l) => ({ ...l, adjust: map.get(l.photo) ?? newAdjust() }));
}

export function createProject(photos: PhotoInfo[], mode: 'random' | 'manual'): Project {
  const format = { key: '4:5', w: 4, h: 5 };
  const look = defaultLook();
  const seed = newSeed();
  const now = Date.now();
  const tree = generate(photos, { ...dims(format), style: mode === 'manual' ? 'grid' : 'auto', seed, gap: look.gap, margin: look.margin }).tree;
  const date = new Date().toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
  // Kurz halten, damit der Name in der Übersicht nicht abgeschnitten wird
  return { schema: 1, id: uid(), name: date, mode, format, style: 'auto', seed, edited: false, tree, photos, look, texts: [], created: now, updated: now };
}

export function remix(p: Project, style: Style = p.style): Project {
  const sig = (t: Node) => layoutRects(t, 100, 100).cells.map((c) => `${c.leaf.photo}${Math.round(c.rect.x)},${Math.round(c.rect.y)},${Math.round(c.rect.w)}`).join();
  const before = sig(p.tree);
  let seed = newSeed();
  let tree = p.tree;
  for (let i = 0; i < 4; i++) {
    seed = newSeed();
    tree = reshuffle(p.tree, p.photos, options(p, seed, style));
    if (sig(tree) !== before) break;
  }
  return { ...p, mode: 'random', style, seed, edited: false, tree };
}

/** Berechnet das Layout für ein anderes Format neu (nicht nur gestreckt). */
export function reformat(p: Project, format: Format): Project {
  if (format.w / format.h === p.format.w / p.format.h) return { ...p, format };
  const next = { ...p, format };
  const pinned = leaves(p.tree).some((l) => l.pinned);
  const { w, h } = dims(format);
  const tree = p.mode === 'random' && !p.edited && !pinned
    ? withAdjust(generate(p.photos, options(next)).tree, p.tree)
    : adapt(p.tree, p.photos, w, h);
  return { ...next, tree };
}

export async function saveThumbnail(p: Project, previews: Previews) {
  await Promise.all(p.photos.map((x) => previews.load(x.id)));
  await Promise.all(FONTS.map((f) => document.fonts.load(`${f.weight} 20px "${f.css}"`).catch(() => [])));
  const s = 420 / Math.max(p.format.w, p.format.h);
  const c = canvas(p.format.w * s, p.format.h * s);
  drawProject(c.getContext('2d')!, p, c.width, c.height, (l) => previews.get(l.photo!, l.adjust), (id) => previews.get(id));
  await putBlob(p.id, 'thumb', await toBlob(c, 'image/jpeg', 0.85));
  free(c);
}
