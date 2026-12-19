import { newAdjust, newCrop, type Leaf, type Node, type PhotoInfo, type Split } from '../model/types.ts';

export interface Rect { x: number; y: number; w: number; h: number }

let counter = 0;
export const uid = () => `${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export const leaf = (p?: PhotoInfo): Leaf => ({ t: 'leaf', id: uid(), photo: p?.id ?? null, pinned: false, crop: newCrop(p), adjust: newAdjust() });

export function split(dir: 'row' | 'col', kids: Node[], ratios?: number[]): Split {
  const r = ratios ?? kids.map(() => 1);
  const sum = r.reduce((a, b) => a + b, 0);
  return { t: 'split', id: uid(), dir, kids, ratios: r.map((v) => v / sum) };
}

export function leaves(n: Node): Leaf[] {
  return n.t === 'leaf' ? [n] : n.kids.flatMap(leaves);
}

/** Zellen in Pixeln. gap/margin sind Anteile der kürzeren Bildkante. */
export function layoutRects(tree: Node, width: number, height: number, gap = 0, margin = 0) {
  const unit = Math.min(width, height);
  const g = gap * unit;
  const m = margin * unit;
  const cells: { leaf: Leaf; rect: Rect }[] = [];
  const dividers: { split: Split; index: number; rect: Rect; length: number }[] = [];
  const walk = (n: Node, r: Rect) => {
    if (n.t === 'leaf') {
      cells.push({ leaf: n, rect: r });
      return;
    }
    const row = n.dir === 'row';
    const total = (row ? r.w : r.h) - g * (n.kids.length - 1);
    let pos = row ? r.x : r.y;
    n.kids.forEach((k, i) => {
      const len = total * n.ratios[i]!;
      walk(k, row ? { x: pos, y: r.y, w: len, h: r.h } : { x: r.x, y: pos, w: r.w, h: len });
      pos += len;
      if (i < n.kids.length - 1) {
        dividers.push({
          split: n,
          index: i,
          length: total,
          rect: row ? { x: pos, y: r.y, w: g, h: r.h } : { x: r.x, y: pos, w: r.w, h: g },
        });
        pos += g;
      }
    });
  };
  walk(tree, { x: m, y: m, w: width - 2 * m, h: height - 2 * m });
  return { cells, dividers };
}

export function photoAspect(p: PhotoInfo, rot = 0) {
  return rot % 180 ? p.h / p.w : p.w / p.h;
}

/** Anteil des Fotos, der bei Zoom 1 abgeschnitten wird. */
export function cropLoss(photo: number, cell: number) {
  return 1 - Math.min(photo / cell, cell / photo);
}

/** 0, wenn die Zelle zur Ausrichtung passt; sonst wie weit sie auf der falschen Seite liegt. */
export function orientationError(photo: number, cell: number) {
  if (photo > 1.05) return cell > 1 ? 0 : -Math.log(cell) + 0.01;
  if (photo < 0.95) return cell < 1 ? 0 : Math.log(cell) + 0.01;
  return Math.max(0, Math.abs(Math.log(cell)) - Math.log(1.34));
}

export function removeLeaf(tree: Node, id: string): Node | null {
  if (tree.t === 'leaf') return tree.id === id ? null : tree;
  const kids: Node[] = [];
  const ratios: number[] = [];
  tree.kids.forEach((k, i) => {
    const next = removeLeaf(k, id);
    if (next) {
      kids.push(next);
      ratios.push(tree.ratios[i]!);
    }
  });
  if (!kids.length) return null;
  if (kids.length === 1) return kids[0]!;
  const sum = ratios.reduce((a, b) => a + b, 0);
  return { ...tree, kids, ratios: ratios.map((r) => r / sum) };
}

export function mapLeaves(tree: Node, fn: (l: Leaf) => Leaf): Node {
  return tree.t === 'leaf' ? fn(tree) : { ...tree, kids: tree.kids.map((k) => mapLeaves(k, fn)) };
}

/** Fügt ein weiteres Foto ein, indem die größte Zelle geteilt wird. */
export function addLeaf(tree: Node, added: Leaf, width: number, height: number): Node {
  const { cells } = layoutRects(tree, width, height);
  const open = cells.filter((c) => !c.leaf.pinned);
  const big = (open.length ? open : cells).reduce((a, b) => (b.rect.w * b.rect.h > a.rect.w * a.rect.h ? b : a));
  const dir = big.rect.w > big.rect.h ? 'row' : 'col';
  const walk = (n: Node): Node =>
    n.t === 'leaf' ? (n.id === big.leaf.id ? split(dir, [n, added]) : n) : { ...n, kids: n.kids.map(walk) };
  return walk(tree);
}

export function moveDivider(tree: Node, splitId: string, index: number, delta: number, min = 0.08): Node {
  if (tree.t === 'leaf') return tree;
  if (tree.id !== splitId) return { ...tree, kids: tree.kids.map((k) => moveDivider(k, splitId, index, delta, min)) };
  const ratios = tree.ratios.slice();
  const sum = ratios[index]! + ratios[index + 1]!;
  const floor = Math.min(min, sum / 2);
  const a = Math.min(sum - floor, Math.max(floor, ratios[index]! + delta));
  ratios[index] = a;
  ratios[index + 1] = sum - a;
  return { ...tree, ratios };
}
