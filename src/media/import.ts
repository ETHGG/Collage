import type { PhotoInfo } from '../model/types.ts';
import { uid } from '../layout/tree.ts';
import { isLowMemory } from '../platform.ts';
import { putBlob } from '../store/db.ts';

export interface Decoded { src: CanvasImageSource; w: number; h: number; close(): void }

/** Dekodiert mit korrekter EXIF-Ausrichtung. */
export async function decode(blob: Blob): Promise<Decoded> {
  try {
    const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    return { src: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close() };
  } catch {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch (e) {
      URL.revokeObjectURL(url);
      throw e;
    }
    return { src: img, w: img.naturalWidth, h: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  }
}

export function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export const free = (c: HTMLCanvasElement) => {
  c.width = 0;
  c.height = 0;
};

export function scaled(img: Decoded, max: number) {
  const s = Math.min(1, max / Math.max(img.w, img.h));
  const c = canvas(img.w * s, img.h * s);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img.src, 0, 0, c.width, c.height);
  return c;
}

export const toBlob = (c: HTMLCanvasElement, type = 'image/jpeg', quality = 0.9) =>
  new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Bild konnte nicht erzeugt werden'))), type, quality));

/** Blickpunkt: Gesichter, falls der Browser sie erkennt, sonst Schwerpunkt der Kanten mit Zug nach oben. */
async function focusPoint(c: HTMLCanvasElement): Promise<{ fx: number; fy: number }> {
  const Detector = (window as any).FaceDetector;
  if (Detector) {
    try {
      const faces: { boundingBox: DOMRectReadOnly }[] = await new Detector({ fastMode: true }).detect(c);
      if (faces.length) {
        let x = 0, y = 0, sum = 0;
        for (const { boundingBox: b } of faces) {
          const a = b.width * b.height;
          x += (b.x + b.width / 2) * a;
          y += (b.y + b.height / 2) * a;
          sum += a;
        }
        return { fx: x / sum / c.width, fy: y / sum / c.height };
      }
    } catch {
      // Erkennung nicht verfügbar
    }
  }
  const small = canvas(48, 48);
  const ctx = small.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(c, 0, 0, 48, 48);
  const d = ctx.getImageData(0, 0, 48, 48).data;
  const lum = (x: number, y: number) => {
    const i = (y * 48 + x) * 4;
    return d[i]! * 0.3 + d[i + 1]! * 0.6 + d[i + 2]! * 0.1;
  };
  let x = 0, y = 0, sum = 0;
  for (let j = 1; j < 47; j++) {
    for (let i = 1; i < 47; i++) {
      const e = (Math.abs(lum(i + 1, j) - lum(i - 1, j)) + Math.abs(lum(i, j + 1) - lum(i, j - 1))) ** 1.5;
      x += i * e;
      y += j * e;
      sum += e;
    }
  }
  free(small);
  if (!sum) return { fx: 0.5, fy: 0.45 };
  return { fx: 0.5 * 0.5 + (x / sum / 47) * 0.5, fy: 0.42 * 0.5 + (y / sum / 47) * 0.5 };
}

export async function importPhoto(file: Blob, previewMax: number): Promise<PhotoInfo> {
  const img = await decode(file);
  const id = uid();
  try {
    const prev = scaled(img, previewMax);
    const thumb = scaled({ src: prev, w: prev.width, h: prev.height, close() {} }, 240);
    const focus = await focusPoint(thumb);
    await putBlob(id, 'orig', file);
    await putBlob(id, 'prev', await toBlob(prev));
    await putBlob(id, 'thumb', await toBlob(thumb, 'image/jpeg', 0.85));
    const info = { id, w: img.w, h: img.h, ...focus };
    free(prev);
    free(thumb);
    return info;
  } finally {
    img.close();
  }
}

export const previewSize = (count: number) => Math.round((count <= 9 ? 1400 : count <= 16 ? 1100 : 850) * (isLowMemory ? 0.75 : 1));

export async function importPhotos(files: File[], total: number, onProgress: (done: number) => void) {
  const photos: PhotoInfo[] = [];
  let failed = 0;
  for (const [i, f] of files.entries()) {
    try {
      photos.push(await importPhoto(f, previewSize(total)));
    } catch {
      failed++;
    }
    onProgress(i + 1);
  }
  return { photos, failed };
}
