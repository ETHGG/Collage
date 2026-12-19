import { layoutRects } from '../layout/tree.ts';
import type { Format, Project } from '../model/types.ts';
import { isLowMemory } from '../platform.ts';
import { canvas, decode, free, toBlob, type Decoded } from '../media/import.ts';
import { getBlob } from '../store/db.ts';
import { drawBackground, drawCell, drawText, FONTS, radiusPx, visibleRegion } from './draw.ts';
import { filterCanvas, isNeutral } from './filters.ts';

/** Sicher unter der iOS-Grenze von 16.777.216 Pixeln je Canvas. */
export const MAX_PIXELS = isLowMemory ? 9_000_000 : 16_000_000;

export type SizeKey = 'standard' | 'large' | 'max';

export function exportSize(format: Format, size: SizeKey) {
  const aspect = format.w / format.h;
  const short = Math.min(aspect, 1 / aspect);
  let long = size === 'standard' ? (format.key === 'iphone' ? 2532 : 1080 / short) : size === 'large' ? (format.key === 'iphone' ? 3000 : 2048 / Math.sqrt(short)) : 6000;
  long = Math.min(long, Math.sqrt(MAX_PIXELS / short), 6000);
  const l = Math.floor(long), s = Math.round(long * short);
  return aspect >= 1 ? { w: l, h: s } : { w: s, h: l };
}

export async function loadFonts() {
  await Promise.all(FONTS.map((f) => document.fonts.load(`${f.weight} 40px "${f.css}"`).catch(() => [])));
}

/** Rendert aus den Originalen; immer nur ein Foto gleichzeitig im Speicher. */
export async function renderExport(p: Project, width: number, height: number, type: 'image/jpeg' | 'image/png', quality: number, onProgress?: (f: number) => void) {
  await loadFonts();
  const out = canvas(width, height);
  const ctx = out.getContext('2d')!;
  const load = async (id: string) => {
    const blob = (await getBlob(id, 'orig')) ?? (await getBlob(id, 'prev'));
    if (!blob) throw new Error('Ein Foto fehlt im Speicher');
    return decode(blob);
  };
  const bg = p.look.background;
  const bgImg = bg.type === 'blur' ? await load(bg.photo).catch(() => undefined) : undefined;
  drawBackground(ctx, p.look, width, height, () => bgImg);
  bgImg?.close();

  const { cells } = layoutRects(p.tree, width, height, p.look.gap, p.look.margin);
  for (const [i, { leaf, rect }] of cells.entries()) {
    if (leaf.photo) {
      const img = await load(leaf.photo);
      try {
        let source: Decoded = img;
        let tmp: HTMLCanvasElement | undefined;
        if (!isNeutral(leaf.adjust)) {
          // Original nur so groß filtern, wie es im Ergebnis gebraucht wird
          const v = visibleRegion(img.w, img.h, leaf.crop, rect.w, rect.h);
          const s = Math.min(1, v.scale);
          tmp = canvas(img.w * s, img.h * s);
          tmp.getContext('2d', { willReadFrequently: true })!.drawImage(img.src, 0, 0, tmp.width, tmp.height);
          filterCanvas(tmp, leaf.adjust);
          source = { src: tmp, w: tmp.width, h: tmp.height, close() {} };
        }
        drawCell(ctx, source, leaf.crop, rect, radiusPx(p.look, width, height));
        if (tmp) free(tmp);
      } finally {
        img.close();
      }
    } else drawCell(ctx, undefined, leaf.crop, rect, radiusPx(p.look, width, height));
    onProgress?.((i + 1) / cells.length);
  }
  for (const t of p.texts) drawText(ctx, t, width, height);
  const blob = await toBlob(out, type, quality);
  free(out);
  return blob;
}
