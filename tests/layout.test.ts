import { describe, expect, it } from 'vitest';
import { adapt, assign, generate, quality, reshuffle } from '../src/layout/generate.ts';
import { parseTemplate, templatesFor } from '../src/layout/templates.ts';
import { addLeaf, layoutRects, leaves, moveDivider, removeLeaf, split, leaf, photoAspect } from '../src/layout/tree.ts';
import { FORMATS, type Node, type PhotoInfo, type Style } from '../src/model/types.ts';

const TALL: [number, number][] = [[3, 4], [2, 3], [3, 4], [9, 16]];
const WIDE: [number, number][] = [[4, 3], [3, 2], [4, 3], [16, 9]];
const MIX: [number, number][] = [[3, 4], [4, 3], [2, 3], [3, 2], [1, 1], [3, 4], [4, 3]];
const photos = (n: number, set: [number, number][]): PhotoInfo[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, w: set[i % set.length]![0] * 1000, h: set[i % set.length]![1] * 1000, fx: 0.5, fy: 0.5 }));

function checkGeometry(tree: Node, w: number, h: number, n: number) {
  const { cells } = layoutRects(tree, w, h);
  expect(cells).toHaveLength(n);
  expect(new Set(cells.map((c) => c.leaf.photo)).size).toBe(n);
  const area = cells.reduce((s, c) => s + c.rect.w * c.rect.h, 0);
  expect(area / (w * h)).toBeCloseTo(1, 6);
  for (const a of cells) {
    expect(a.rect.x).toBeGreaterThanOrEqual(-1e-6);
    expect(a.rect.y).toBeGreaterThanOrEqual(-1e-6);
    expect(a.rect.x + a.rect.w).toBeLessThanOrEqual(w + 1e-6);
    expect(a.rect.y + a.rect.h).toBeLessThanOrEqual(h + 1e-6);
    for (const b of cells) {
      if (a === b) continue;
      const ox = Math.min(a.rect.x + a.rect.w, b.rect.x + b.rect.w) - Math.max(a.rect.x, b.rect.x);
      const oy = Math.min(a.rect.y + a.rect.h, b.rect.y + b.rect.h) - Math.max(a.rect.y, b.rect.y);
      expect(Math.min(ox, oy)).toBeLessThan(1e-6);
    }
  }
}

const size = (f: { w: number; h: number }) => ({ w: 1000, h: Math.round((1000 * f.h) / f.w) });

describe('Zufallslayout', () => {
  for (const [name, set] of [['Hochformat', TALL], ['Querformat', WIDE], ['gemischt', MIX]] as const) {
    it(`${name}: 4–30 Fotos in allen Formaten ohne Lücken, passend ausgerichtet, Beschnitt ≤ 25 %`, () => {
      const failures: string[] = [];
      for (const f of FORMATS) {
        const { w, h } = size(f);
        for (const n of [4, 5, 6, 7, 9, 12, 16, 22, 30]) {
          const c = generate(photos(n, set), { w, h, style: 'auto', seed: n * 31 + 7, gap: 0.014, margin: 0.014 });
          checkGeometry(c.tree, w, h, n);
          if (c.q.maxCrop > 0.25 || c.q.orientation > 0) failures.push(`${f.key} n=${n} ${c.style} crop=${c.q.maxCrop.toFixed(2)} o=${c.q.orientation.toFixed(2)}`);
        }
      }
      expect(failures).toEqual([]);
    }, 120000);
  }

  it('2 und 3 Fotos: lückenlos, und Grenzen werden eingehalten, wo es überhaupt geht', () => {
    for (const set of [TALL, WIDE, MIX]) {
      for (const f of FORMATS) {
        const { w, h } = size(f);
        for (const n of [2, 3]) {
          const list = photos(n, set);
          const c = generate(list, { w, h, style: 'auto', seed: 3 });
          checkGeometry(c.tree, w, h, n);
          // Vergleich mit dem besten aller möglichen Bäume
          const min = Math.min(...allTrees(list).map((t) => quality(t, list, w, h).maxCrop));
          expect(c.q.maxCrop).toBeLessThanOrEqual(Math.max(0.25, min + 0.14));
        }
      }
    }
  }, 60000);

  it('hält die Grenzen in jedem Stil', () => {
    for (const style of ['grid', 'mixed', 'hero', 'rows', 'columns'] as Style[]) {
      for (const n of [5, 8, 14]) {
        const c = generate(photos(n, MIX), { w: 1000, h: 1250, style, seed: 11 });
        checkGeometry(c.tree, 1000, 1250, n);
        expect(c.q.maxCrop, `${style} ${n}`).toBeLessThanOrEqual(0.25);
        expect(c.q.meanCrop, `${style} ${n}`).toBeLessThanOrEqual(0.18);
        expect(c.q.orientation, `${style} ${n}`).toBe(0);
      }
    }
  });

  it('Hauptbild ist deutlich größer als alle anderen', () => {
    const c = generate(photos(6, MIX), { w: 1000, h: 1000, style: 'hero', seed: 5 });
    expect(c.q.heroRatio).toBeGreaterThanOrEqual(1.6);
  });

  it('Neu mischen liefert unterschiedliche Ergebnisse', () => {
    for (const n of [4, 9, 20]) {
      const seen = new Set(
        Array.from({ length: 10 }, (_, seed) => {
          const c = generate(photos(n, MIX), { w: 1000, h: 1250, style: 'auto', seed: seed + 1 });
          return JSON.stringify(layoutRects(c.tree, 100, 125).cells.map((x) => [x.leaf.photo, Math.round(x.rect.x), Math.round(x.rect.y), Math.round(x.rect.w)]));
        }),
      );
      expect(seen.size).toBeGreaterThanOrEqual(7);
    }
  });

  it('angepinnte Fotos behalten Position und Größe', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const list = photos(8, MIX);
      const opt = { w: 1000, h: 1250, style: 'auto' as Style, seed, gap: 0.02, margin: 0.02 };
      const tree = generate(list, opt).tree;
      const ls = leaves(tree);
      ls[seed % ls.length]!.pinned = true;
      ls[(seed + 3) % ls.length]!.pinned = true;
      const next = reshuffle(tree, list, { ...opt, seed: seed + 100 });
      const rect = (t: Node, id: string) => layoutRects(t, 1000, 1250, 0.02, 0.02).cells.find((c) => c.leaf.id === id)!.rect;
      for (const l of ls.filter((x) => x.pinned)) {
        const a = rect(tree, l.id), b = rect(next, l.id);
        for (const k of ['x', 'y', 'w', 'h'] as const) expect(b[k]).toBeCloseTo(a[k], 4);
      }
      expect(new Set(leaves(next).map((l) => l.photo)).size).toBe(8);
    }
  });
});

describe('Vorlagen und Bearbeiten', () => {
  it('bietet je Anzahl 2–9 mindestens 6 verschiedene Vorlagen, auch für mehr Fotos', () => {
    for (let n = 2; n <= 30; n++) {
      const t = templatesFor(n);
      expect(t.length, `n=${n}`).toBeGreaterThanOrEqual(n <= 9 ? 6 : 4);
      for (const s of t) expect(leaves(parseTemplate(s)), s).toHaveLength(n);
    }
  });

  it('adapt ordnet Ausrichtungen beim Formatwechsel neu zu', () => {
    const list = photos(4, MIX);
    const tree = adapt(parseTemplate('r(c(1,1),c(1,1))'), list, 1000, 1000);
    checkGeometry(adapt(tree, list, 1600, 900), 1600, 900, 4);
  });

  it('Trennlinie verschieben und Zelle entfernen halten die Anteile bei 1', () => {
    const s = split('row', [leaf(), leaf(), leaf()]);
    const moved = moveDivider(s, s.id, 0, 5) as typeof s;
    expect(moved.ratios.reduce((a, b) => a + b)).toBeCloseTo(1);
    expect(Math.min(...moved.ratios)).toBeGreaterThanOrEqual(0.08 - 1e-9);
    const rest = removeLeaf(s, s.kids[0]!.id) as typeof s;
    expect(rest.ratios).toEqual([0.5, 0.5]);
  });

  it('Filter wandern beim Neuzuordnen mit dem Foto', () => {
    const list = photos(4, MIX);
    const tree = assign(parseTemplate('r(1,1,1,1)'), list, 1000, 1000);
    leaves(tree)[0]!.adjust = { filter: 'sepia', brightness: 0, contrast: 0, saturation: 0 };
    const id = leaves(tree)[0]!.photo;
    const next = assign(parseTemplate('c(1,1,1,1)') , list, 1000, 1000);
    const moved = assign({ ...(tree as any), dir: 'col', kids: [...(tree as any).kids].reverse() }, list, 1000, 1000);
    expect(leaves(moved).find((l) => l.photo === id)!.adjust.filter).toBe('sepia');
    expect(leaves(moved).filter((l) => l.adjust.filter === 'sepia')).toHaveLength(1);
    expect(leaves(next)).toHaveLength(4);
  });

  it('ein neues Foto teilt keine angepinnte Zelle', () => {
    const tree = split('row', [leaf(), leaf()], [3, 1]);
    leaves(tree)[0]!.pinned = true;
    const next = addLeaf(tree, leaf(), 1000, 1000) as typeof tree;
    expect(next.kids[0]!.id).toBe(tree.kids[0]!.id);
  });

  it('Seitenverhältnis berücksichtigt Drehung', () => {
    expect(photoAspect({ id: 'a', w: 4, h: 3, fx: 0.5, fy: 0.5 }, 90)).toBeCloseTo(0.75);
  });
});

function allTrees(list: PhotoInfo[]): Node[] {
  if (list.length === 1) return [leaf(list[0])];
  const out: Node[] = [];
  for (let mask = 1; mask < (1 << list.length) - 1; mask++) {
    const a = list.filter((_, i) => mask & (1 << i));
    const b = list.filter((_, i) => !(mask & (1 << i)));
    for (const x of allTrees(a)) for (const y of allTrees(b)) for (const dir of ['row', 'col'] as const) {
      // Bestmögliche Anteile: nach natürlichem Seitenverhältnis
      const na = natural(x, list), nb = natural(y, list);
      out.push(split(dir, [x, y], dir === 'row' ? [na, nb] : [1 / na, 1 / nb]));
    }
  }
  return out;
}
function natural(n: Node, list: PhotoInfo[]): number {
  if (n.t === 'leaf') return photoAspect(list.find((p) => p.id === n.photo)!);
  const a = n.kids.map((k) => natural(k, list));
  return n.dir === 'row' ? a.reduce((s, v) => s + v, 0) : 1 / a.reduce((s, v) => s + 1 / v, 0);
}
