import { filterCanvas, isNeutral } from '../render/filters.ts';
import type { Adjust } from '../model/types.ts';
import { getBlob } from '../store/db.ts';
import { canvas, decode, free, type Decoded } from './import.ts';

/** Vorschaubilder des geöffneten Projekts; gefilterte Fassungen werden je Foto einmal berechnet. */
export class Previews {
  private base = new Map<string, Decoded>();
  private loading = new Map<string, Promise<void>>();
  private filtered = new Map<string, { key: string; c: HTMLCanvasElement }>();
  private closed = false;
  /** Während eines Reglers: verkleinert filtern, damit es flüssig bleibt. */
  fast = false;

  constructor(private kind: 'prev' | 'thumb', private onLoad: () => void) {}

  load(id: string) {
    let p = this.loading.get(id);
    if (!p) {
      p = (async () => {
        const blob = await getBlob(id, this.kind);
        if (!blob) return;
        const img = await decode(blob);
        if (this.closed) img.close();
        else {
          this.base.set(id, img);
          this.onLoad();
        }
      })().catch(() => {});
      this.loading.set(id, p);
    }
    return p;
  }

  get(id: string, adjust?: Adjust): Decoded | undefined {
    const img = this.base.get(id);
    if (!img) {
      void this.load(id);
      return undefined;
    }
    if (!adjust || isNeutral(adjust)) return img;
    const s = this.fast ? Math.min(1, 360 / Math.max(img.w, img.h)) : 1;
    const key = `${s}${JSON.stringify(adjust)}`;
    const slot = `${id}|${key}`;
    let hit = this.filtered.get(slot);
    if (!hit) {
      // Nur wenige Fassungen je Foto behalten, sonst wächst der Speicher beim Schieben
      const own = [...this.filtered.keys()].filter((k) => k.startsWith(`${id}|`));
      while (own.length >= 2) {
        const k = own.shift()!;
        free(this.filtered.get(k)!.c);
        this.filtered.delete(k);
      }
      const c = canvas(img.w * s, img.h * s);
      c.getContext('2d', { willReadFrequently: true })!.drawImage(img.src, 0, 0, c.width, c.height);
      filterCanvas(c, adjust);
      hit = { key, c };
      this.filtered.set(slot, hit);
    }
    return { src: hit.c, w: img.w, h: img.h, close() {} };
  }

  dispose() {
    this.closed = true;
    for (const i of this.base.values()) i.close();
    for (const f of this.filtered.values()) free(f.c);
    this.base.clear();
    this.filtered.clear();
    this.loading.clear();
  }
}
