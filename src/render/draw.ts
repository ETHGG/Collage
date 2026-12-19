import { layoutRects, type Rect } from '../layout/tree.ts';
import type { Crop, Leaf, Look, Project, TextItem } from '../model/types.ts';
import { canvas, free, type Decoded } from '../media/import.ts';

export type Source = (leaf: Leaf) => Decoded | undefined;

/** Welcher Teil des (gedrehten) Fotos in eine Zelle passt, in Foto-Pixeln. */
export function visibleRegion(w: number, h: number, crop: Crop, cellW: number, cellH: number) {
  const rw = crop.rot % 180 ? h : w;
  const rh = crop.rot % 180 ? w : h;
  const scale = Math.max(cellW / rw, cellH / rh) * crop.zoom;
  const sw = cellW / scale, sh = cellH / scale;
  const sx = Math.min(rw - sw, Math.max(0, crop.fx * rw - sw / 2));
  const sy = Math.min(rh - sh, Math.max(0, crop.fy * rh - sh / 2));
  return { sx, sy, sw, sh, scale, rw, rh };
}

export function roundRectPath(ctx: CanvasRenderingContext2D, r: Rect, radius: number) {
  const q = Math.min(radius, r.w / 2, r.h / 2);
  ctx.beginPath();
  ctx.moveTo(r.x + q, r.y);
  ctx.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, q);
  ctx.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, q);
  ctx.arcTo(r.x, r.y + r.h, r.x, r.y, q);
  ctx.arcTo(r.x, r.y, r.x + r.w, r.y, q);
  ctx.closePath();
}

export function drawCell(ctx: CanvasRenderingContext2D, img: Decoded | undefined, crop: Crop, r: Rect, radius: number) {
  ctx.save();
  roundRectPath(ctx, r, radius);
  if (!img) {
    ctx.fillStyle = '#d9d9d6';
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.clip();
  const v = visibleRegion(img.w, img.h, crop, r.w, r.h);
  ctx.translate(r.x, r.y);
  ctx.scale(v.scale, v.scale);
  ctx.translate(-v.sx + v.rw / 2, -v.sy + v.rh / 2);
  if (crop.flip) ctx.scale(-1, 1);
  ctx.rotate((crop.rot * Math.PI) / 180);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img.src, -img.w / 2, -img.h / 2, img.w, img.h);
  ctx.restore();
}

export const TEXTURES: { id: string; label: string; base: string; ink: string }[] = [
  { id: 'paper', label: 'Papier', base: '#f1ede4', ink: 'rgba(90,75,50,0.10)' },
  { id: 'linen', label: 'Leinen', base: '#e7e3da', ink: 'rgba(80,70,55,0.09)' },
  { id: 'dots', label: 'Punkte', base: '#f4f4f1', ink: 'rgba(30,30,30,0.14)' },
  { id: 'grid', label: 'Karo', base: '#f6f7f5', ink: 'rgba(40,80,70,0.13)' },
  { id: 'slate', label: 'Körnung', base: '#24272a', ink: 'rgba(255,255,255,0.07)' },
];

const tiles = new Map<string, HTMLCanvasElement>();

function textureTile(name: string) {
  let t = tiles.get(name);
  if (t) return t;
  const def = TEXTURES.find((x) => x.id === name) ?? TEXTURES[0]!;
  t = canvas(240, 240);
  const ctx = t.getContext('2d')!;
  ctx.fillStyle = def.base;
  ctx.fillRect(0, 0, 240, 240);
  ctx.fillStyle = def.ink;
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (name === 'paper' || name === 'slate') {
    for (let i = 0; i < 2600; i++) ctx.fillRect(rand() * 240, rand() * 240, 1 + rand() * 1.5, 1 + rand() * 1.5);
  } else if (name === 'linen') {
    for (let i = 0; i < 240; i += 3) {
      ctx.globalAlpha = 0.4 + rand() * 0.6;
      ctx.fillRect(0, i, 240, 1);
      ctx.globalAlpha = 0.4 + rand() * 0.6;
      ctx.fillRect(i, 0, 1, 240);
    }
  } else if (name === 'dots') {
    for (let y = 12; y < 240; y += 24) for (let x = 12; x < 240; x += 24) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, 7);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 240; i += 30) {
      ctx.fillRect(0, i, 240, 1.5);
      ctx.fillRect(i, 0, 1.5, 240);
    }
  }
  tiles.set(name, t);
  return t;
}

/** Weichzeichnen über ein kleines Zwischenbild mit Box-Filter. */
function blurred(img: Decoded, width: number, height: number) {
  const s = 72 / Math.max(width, height);
  const c = canvas(width * s, height * s);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  drawCell(ctx, img, { zoom: 1.15, fx: 0.5, fy: 0.5, rot: 0, flip: false }, { x: 0, y: 0, w: c.width, h: c.height }, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const { width: w, height: h } = data;
  let src = data.data;
  for (let pass = 0; pass < 3; pass++) {
    for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
      const out = new Uint8ClampedArray(src.length);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let r = 0, g = 0, b = 0;
        for (let k = -3; k <= 3; k++) {
          const i = (Math.min(h - 1, Math.max(0, y + dy * k)) * w + Math.min(w - 1, Math.max(0, x + dx * k))) * 4;
          r += src[i]!;
          g += src[i + 1]!;
          b += src[i + 2]!;
        }
        const o = (y * w + x) * 4;
        out[o] = r / 7;
        out[o + 1] = g / 7;
        out[o + 2] = b / 7;
        out[o + 3] = 255;
      }
      src = out;
    }
  }
  data.data.set(src);
  ctx.putImageData(data, 0, 0);
  return c;
}

const blurCache = new WeakMap<object, Map<string, HTMLCanvasElement>>();

export function drawBackground(ctx: CanvasRenderingContext2D, look: Look, w: number, h: number, photo?: (id: string) => Decoded | undefined) {
  const bg = look.background;
  ctx.fillStyle = bg.type === 'color' ? bg.color : '#888888';
  ctx.fillRect(0, 0, w, h);
  if (bg.type === 'texture') {
    const t = textureTile(bg.name);
    const pattern = ctx.createPattern(t, 'repeat')!;
    const s = Math.min(w, h) / 900;
    ctx.save();
    ctx.scale(s, s);
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w / s, h / s);
    ctx.restore();
  } else if (bg.type === 'blur') {
    const img = photo?.(bg.photo);
    if (!img) return;
    const key = `${Math.round((w / h) * 100)}`;
    let perImage = blurCache.get(img.src as object);
    if (!perImage) blurCache.set(img.src as object, (perImage = new Map()));
    let c = perImage.get(key);
    if (!c) perImage.set(key, (c = blurred(img, w, h)));
    ctx.drawImage(c, 0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, 0, w, h);
  }
}

export const FONTS: { id: string; label: string; css: string; weight: number }[] = [
  { id: 'inter', label: 'Klar', css: 'Inter', weight: 600 },
  { id: 'fraunces', label: 'Serif', css: 'Fraunces', weight: 500 },
  { id: 'caveat', label: 'Handschrift', css: 'Caveat', weight: 600 },
  { id: 'bebas', label: 'Plakat', css: 'Bebas Neue', weight: 400 },
];

export const fontSpec = (t: TextItem, unit: number) => {
  const f = FONTS.find((x) => x.id === t.font) ?? FONTS[0]!;
  return `${f.weight} ${t.size * unit}px "${f.css}", -apple-system, sans-serif`;
};

export function textBounds(ctx: CanvasRenderingContext2D, t: TextItem, w: number, h: number): Rect {
  const unit = Math.min(w, h);
  ctx.save();
  ctx.font = fontSpec(t, unit);
  const lines = t.text.split('\n');
  const width = Math.max(...lines.map((l) => ctx.measureText(l).width), t.size * unit);
  ctx.restore();
  const height = lines.length * t.size * unit * 1.18;
  const x = t.x * w - (t.align === 'left' ? 0 : t.align === 'center' ? width / 2 : width);
  return { x, y: t.y * h - height / 2, w: width, h: height };
}

export function drawText(ctx: CanvasRenderingContext2D, t: TextItem, w: number, h: number) {
  const unit = Math.min(w, h);
  ctx.save();
  ctx.font = fontSpec(t, unit);
  ctx.fillStyle = t.color;
  ctx.textAlign = t.align;
  ctx.textBaseline = 'middle';
  const lines = t.text.split('\n');
  const lh = t.size * unit * 1.18;
  lines.forEach((line, i) => ctx.fillText(line, t.x * w, t.y * h + (i - (lines.length - 1) / 2) * lh));
  ctx.restore();
}

export function radiusPx(look: Look, w: number, h: number) {
  return look.radius * Math.min(w, h);
}

export function drawProject(ctx: CanvasRenderingContext2D, p: Project, w: number, h: number, source: Source, photo: (id: string) => Decoded | undefined, withTexts = true) {
  drawBackground(ctx, p.look, w, h, photo);
  const { cells } = layoutRects(p.tree, w, h, p.look.gap, p.look.margin);
  for (const { leaf, rect } of cells) drawCell(ctx, leaf.photo ? source(leaf) : undefined, leaf.crop, rect, radiusPx(p.look, w, h));
  if (withTexts) for (const t of p.texts) drawText(ctx, t, w, h);
}

export { free };
