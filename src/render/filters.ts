import type { Adjust } from '../model/types.ts';

/** Farbmatrix 3×4 (Zeilen: R, G, B; letzte Spalte Versatz 0–255). ctx.filter gibt es in Safari nicht. */
type M = number[];

const identity = (): M => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

function mul(a: M, b: M): M {
  const out: M = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      let v = c === 3 ? a[r * 4 + 3]! : 0;
      for (let k = 0; k < 3; k++) v += a[r * 4 + k]! * b[k * 4 + c]!;
      out.push(v);
    }
  }
  return out;
}

const saturate = (s: number): M => {
  const r = 0.2126 * (1 - s), g = 0.7152 * (1 - s), b = 0.0722 * (1 - s);
  return [r + s, g, b, 0, r, g + s, b, 0, r, g, b + s, 0];
};
const contrast = (c: number): M => [c, 0, 0, 128 * (1 - c), 0, c, 0, 128 * (1 - c), 0, 0, c, 128 * (1 - c)];
const scale = (r: number, g: number, b: number): M => [r, 0, 0, 0, 0, g, 0, 0, 0, 0, b, 0];
const offset = (r: number, g = r, b = r): M => [1, 0, 0, r, 0, 1, 0, g, 0, 0, 1, b];
const sepia: M = [0.45, 0.77, 0.19, 0, 0.35, 0.69, 0.17, 0, 0.27, 0.53, 0.13, 0];

const chain = (...steps: M[]) => steps.reduce((acc, m) => mul(m, acc), identity());

export const FILTERS: { id: string; label: string; matrix: M }[] = [
  { id: 'original', label: 'Original', matrix: identity() },
  { id: 'clear', label: 'Klar', matrix: chain(contrast(1.08), saturate(1.08), offset(4)) },
  { id: 'warm', label: 'Warm', matrix: chain(scale(1.07, 1.01, 0.91), offset(4, 2, 0)) },
  { id: 'cool', label: 'Kühl', matrix: chain(scale(0.93, 1.0, 1.08), saturate(0.95)) },
  { id: 'soft', label: 'Sanft', matrix: chain(contrast(0.9), saturate(0.92), offset(10, 8, 6)) },
  { id: 'vivid', label: 'Kräftig', matrix: chain(saturate(1.28), contrast(1.06)) },
  { id: 'faded', label: 'Verblasst', matrix: chain(saturate(0.7), contrast(0.84), offset(20, 18, 16)) },
  { id: 'matte', label: 'Matt', matrix: chain(contrast(0.88), offset(14, 14, 18), saturate(0.85)) },
  { id: 'dusk', label: 'Abend', matrix: chain(scale(1.04, 0.94, 0.9), contrast(1.1), offset(-6, -6, 2)) },
  { id: 'mono', label: 'Schwarzweiß', matrix: saturate(0) },
  { id: 'silver', label: 'Silber', matrix: chain(saturate(0), contrast(1.28), offset(4)) },
  { id: 'sepia', label: 'Sepia', matrix: chain(sepia, contrast(0.96), offset(6)) },
];

export const isNeutral = (a: Adjust) => a.filter === 'original' && !a.brightness && !a.contrast && !a.saturation;

export function adjustMatrix(a: Adjust): M {
  const preset = FILTERS.find((f) => f.id === a.filter) ?? FILTERS[0]!;
  return chain(preset.matrix, saturate(1 + a.saturation / 100), contrast(1 + a.contrast / 200), offset(a.brightness * 0.8));
}

export function applyMatrix(data: Uint8ClampedArray, m: M) {
  const [a, b, c, d, e, f, g, h, i, j, k, l] = m as [number, number, number, number, number, number, number, number, number, number, number, number];
  for (let p = 0; p < data.length; p += 4) {
    const r = data[p]!, gr = data[p + 1]!, bl = data[p + 2]!;
    data[p] = a * r + b * gr + c * bl + d;
    data[p + 1] = e * r + f * gr + g * bl + h;
    data[p + 2] = i * r + j * gr + k * bl + l;
  }
}

export function filterCanvas(c: HTMLCanvasElement, a: Adjust) {
  if (isNeutral(a)) return;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, c.width, c.height);
  applyMatrix(img.data, adjustMatrix(a));
  ctx.putImageData(img, 0, 0);
}
