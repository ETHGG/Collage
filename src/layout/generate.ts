import { newAdjust, type Leaf, type Node, type PhotoInfo, type Split, type Style } from '../model/types.ts';
import { randInt, rng, shuffle, type Rng } from './rng.ts';
import { cropLoss, layoutRects, leaf, leaves, orientationError, photoAspect, split } from './tree.ts';

export const CROP_LIMIT = 0.22;

/** Baum mit natürlichem Seitenverhältnis (alle Fotos unbeschnitten, ohne Abstände). */
interface Built { node: Node; a: number }

const one = (p: PhotoInfo): Built => ({ node: leaf(p), a: photoAspect(p) });

function join(dir: 'row' | 'col', parts: Built[]): Built {
  if (parts.length === 1) return parts[0]!;
  const w = parts.map((p) => (dir === 'row' ? p.a : 1 / p.a));
  const sum = w.reduce((x, y) => x + y, 0);
  return { node: split(dir, parts.map((p) => p.node), w), a: dir === 'row' ? sum : 1 / sum };
}

/** Rekursive Teilung, die auf das Zielverhältnis zusteuert. */
function guillotine(r: Rng, photos: PhotoInfo[], target: number): Built {
  if (photos.length === 1) return one(photos[0]!);
  const natural = target >= 1 ? 'row' : 'col';
  const dir = r() < 0.72 ? natural : natural === 'row' ? 'col' : 'row';
  const k = photos.length > 2 && r() < 0.3 ? 3 : 2;
  const cuts = new Set<number>();
  while (cuts.size < k - 1) cuts.add(randInt(r, 1, photos.length - 1));
  const bounds = [0, ...[...cuts].sort((a, b) => a - b), photos.length];
  const groups = bounds.slice(1).map((end, i) => photos.slice(bounds[i]!, end));
  const weights = groups.map((g) => g.length * (0.7 + r() * 0.8));
  const total = weights.reduce((a, b) => a + b, 0);
  return join(dir, groups.map((g, i) => {
    const share = weights[i]! / total;
    return guillotine(r, g, dir === 'row' ? target * share : target / share);
  }));
}

/** Zeilen (dir = 'row') bzw. Spalten (dir = 'col') gleichmäßig gefüllt. */
function lines(r: Rng, photos: PhotoInfo[], target: number, dir: 'row' | 'col'): Built {
  const len = (p: PhotoInfo) => (dir === 'row' ? photoAspect(p) : 1 / photoAspect(p));
  const total = photos.reduce((s, p) => s + len(p), 0);
  const t = dir === 'row' ? target : 1 / target;
  const ideal = Math.sqrt(total / t);
  const count = Math.max(1, Math.min(photos.length, Math.round(ideal) + randInt(r, -1, 1)));
  const groups: PhotoInfo[][] = [];
  let i = 0;
  let used = 0;
  for (let g = 0; g < count; g++) {
    const want = (total - used) / (count - g);
    const group = [photos[i]!];
    let sum = len(photos[i]!);
    i++;
    const jitter = 0.75 + r() * 0.5;
    while (i < photos.length - (count - g - 1) && (g === count - 1 || sum + len(photos[i]!) / 2 <= want * jitter)) {
      sum += len(photos[i]!);
      group.push(photos[i]!);
      i++;
    }
    used += sum;
    groups.push(group);
  }
  return join(dir === 'row' ? 'col' : 'row', groups.map((g) => join(dir, g.map(one))));
}

/** Ein großes Foto, der Rest daneben, darunter oder über Eck. */
function hero(r: Rng, photos: PhotoInfo[], target: number): Built {
  const [first, ...rest] = photos as [PhotoInfo, ...PhotoInfo[]];
  const big = one(first);
  const first_ = r() < 0.6;
  const place = (dir: 'row' | 'col', a: Built, b: Built) => join(dir, first_ ? [a, b] : [b, a]);
  const dir = r() < 0.5 ? 'row' : 'col';
  const restTarget = (share: number) => (dir === 'row' ? target * share : target / share);
  if (rest.length >= 4 && r() < 0.35) {
    const cut = randInt(r, 2, rest.length - 2);
    const other = dir === 'row' ? 'col' : 'row';
    const side = lines(r, rest.slice(0, cut), restTarget(0.3), other === 'col' ? 'col' : 'row');
    const top = place(dir, big, join(other, leaves(side.node).map((l) => one(rest.find((p) => p.id === l.photo)!))));
    const under = join(dir, rest.slice(cut).map(one));
    return place(other, top, under);
  }
  const share = 0.25 + r() * 0.25;
  const roll = r();
  const others =
    roll < 0.4 ? join(dir === 'row' ? 'col' : 'row', rest.map(one))
    : roll < 0.7 ? lines(r, rest, restTarget(share), r() < 0.5 ? 'row' : 'col')
    : guillotine(r, rest, restTarget(share));
  return place(dir, big, others);
}

/** Gleich große Kacheln; passt das nicht zur Ausrichtung, Zeilen gleicher Ausrichtung. */
function grid(r: Rng, photos: PhotoInfo[], target: number): Built {
  const n = photos.length;
  if (r() < 0.5) {
    const cols = randInt(r, 1, Math.min(n, 8));
    const rows = Math.ceil(n / cols);
    const sorted = r() < 0.5 ? photos : [...photos].sort((a, b) => photoAspect(a) - photoAspect(b));
    const out: Node[] = [];
    let i = 0;
    for (let y = 0; y < rows; y++) {
      // Rest gleichmäßig verteilen, damit keine einzelne Kachel übrig bleibt
      const c = Math.floor(n / rows) + (y < n % rows ? 1 : 0);
      const row = sorted.slice(i, i + c).map((p) => leaf(p));
      i += c;
      out.push(row.length === 1 ? row[0]! : split('row', row));
    }
    return { node: out.length === 1 ? out[0]! : split('col', out), a: target };
  }
  const tall = photos.filter((p) => photoAspect(p) < 1);
  const wide = photos.filter((p) => photoAspect(p) >= 1);
  const rowsOf = (list: PhotoInfo[]) => {
    const per = randInt(r, 1, Math.min(6, list.length));
    const res: PhotoInfo[][] = [];
    const rows = Math.ceil(list.length / per);
    let i = 0;
    for (let y = 0; y < rows; y++) {
      const c = Math.floor(list.length / rows) + (y < list.length % rows ? 1 : 0);
      res.push(list.slice(i, i + c));
      i += c;
    }
    return res;
  };
  const groups = shuffle(r, [...(tall.length ? rowsOf(tall) : []), ...(wide.length ? rowsOf(wide) : [])]);
  return join('col', groups.map((g) => join('row', g.map(one))));
}

export interface Quality { maxCrop: number; meanCrop: number; orientation: number; minArea: number; spread: number; heroRatio: number }

export function quality(tree: Node, photos: PhotoInfo[], w: number, h: number, gap = 0, margin = 0): Quality {
  const byId = new Map(photos.map((p) => [p.id, p]));
  const { cells } = layoutRects(tree, w, h, gap, margin);
  let maxCrop = 0, sumCrop = 0, orientation = 0, count = 0;
  const areas: number[] = [];
  for (const { leaf: l, rect } of cells) {
    areas.push(rect.w * rect.h);
    const p = l.photo ? byId.get(l.photo) : undefined;
    if (!p) continue;
    const a = photoAspect(p, l.crop.rot);
    const c = Math.max(1e-3, rect.w) / Math.max(1e-3, rect.h);
    const loss = cropLoss(a, c);
    maxCrop = Math.max(maxCrop, loss);
    sumCrop += loss;
    orientation += orientationError(a, c);
    count++;
  }
  const mean = areas.reduce((a, b) => a + b, 0) / areas.length;
  const sorted = [...areas].sort((a, b) => b - a);
  return {
    maxCrop,
    meanCrop: count ? sumCrop / count : 0,
    orientation,
    minArea: Math.min(...areas) / mean,
    spread: Math.sqrt(areas.reduce((s, a) => s + (a / mean - 1) ** 2, 0) / areas.length),
    heroRatio: sorted.length > 1 ? sorted[0]! / sorted[1]! : 1,
  };
}

export interface Candidate { tree: Node; q: Quality; cost: number; ok: boolean; style: Style }

const STYLES = ['grid', 'mixed', 'hero', 'rows', 'columns'] as const;

function build(r: Rng, style: Exclude<Style, 'auto'>, photos: PhotoInfo[], target: number): Built {
  const order = shuffle(r, photos);
  switch (style) {
    case 'grid': return grid(r, order, target);
    case 'mixed': return guillotine(r, order, target);
    case 'hero': return hero(r, order, target);
    case 'rows': return lines(r, order, target, 'row');
    case 'columns': return lines(r, order, target, 'col');
  }
}

function judge(tree: Node, style: Exclude<Style, 'auto'>, photos: PhotoInfo[], w: number, h: number, look: { gap: number; margin: number }): Candidate {
  const q = quality(tree, photos, w, h, look.gap, look.margin);
  const minNeeded = style === 'hero' ? 0.2 : style === 'grid' ? 0.55 : 0.3;
  let shape = 0;
  if (style === 'mixed') shape = Math.abs(q.spread - 0.55) * 0.12;
  if (style === 'grid') shape = q.spread * 0.25;
  if (style === 'rows' || style === 'columns') shape = q.spread * 0.04;
  const heroOk = style !== 'hero' || photos.length < 3 || q.heroRatio >= 1.6;
  if (style === 'hero') shape = heroOk ? 0 : 0.4;
  const tiny = Math.max(0, minNeeded - q.minArea);
  const over = Math.max(0, q.maxCrop - CROP_LIMIT);
  return {
    tree, q, style,
    ok: q.orientation === 0 && q.maxCrop <= CROP_LIMIT && tiny === 0 && heroOk,
    cost: q.meanCrop + q.maxCrop * 0.4 + shape + tiny * 0.6 + over * 3 + q.orientation * 1.2,
  };
}

const signature = (c: Candidate, w: number, h: number) =>
  layoutRects(c.tree, w, h).cells
    .map(({ rect, leaf: l }) => `${l.photo}:${Math.round((rect.x / w) * 20)},${Math.round((rect.y / h) * 20)},${Math.round((rect.w / w) * 20)}`)
    .sort()
    .join('|');

export interface GenerateOptions { w: number; h: number; style: Style; seed: number; gap?: number; margin?: number }

/** Erzeugt viele Kandidaten und wählt mit Zufall einen der besten. */
export function generate(photos: PhotoInfo[], opt: GenerateOptions): Candidate {
  const { w, h, style, seed } = opt;
  const look = { gap: opt.gap ?? 0, margin: opt.margin ?? 0 };
  if (photos.length === 1) return judge(leaf(photos[0]), 'grid', photos, w, h, look);
  const r = rng(seed);
  const wanted: Exclude<Style, 'auto'> = style === 'auto' ? STYLES[randInt(r, 0, STYLES.length - 1)]! : style;
  const target = w / h;
  const run = (s: Exclude<Style, 'auto'>, count: number) => {
    const list: Candidate[] = [];
    for (let i = 0; i < count; i++) list.push(judge(build(r, s, photos, target * (0.85 + r() * 0.3)).node, s, photos, w, h, look));
    return list;
  };
  const count = photos.length > 16 ? 700 : 450;
  let list = run(wanted, count);
  if (!list.some((c) => c.ok)) {
    if (style === 'auto') {
      for (const s of STYLES) if (s !== wanted) list = list.concat(run(s, 200));
    } else {
      list = list.concat(run(wanted, count * 2));
      // Stil bei diesen Fotos nicht sauber möglich: lieber passende Zellen als starker Beschnitt
      if (!list.some((c) => c.ok)) for (const s of ['mixed', 'rows', 'columns'] as const) list = list.concat(run(s, 250));
    }
  }
  list.sort((a, b) => Number(b.ok) - Number(a.ok) || a.cost - b.cost);
  const best = list[0]!;
  const near = best.ok ? 0.07 : 0.015;
  const seen = new Set<string>();
  const pool: Candidate[] = [];
  for (const c of list) {
    if (c.ok !== best.ok || c.cost > best.cost + near) continue;
    const s = signature(c, w, h);
    if (seen.has(s)) continue;
    seen.add(s);
    pool.push(c);
    if (pool.length >= 24) break;
  }
  return pool[Math.floor(r() * pool.length)]!;
}

/** Ordnet Fotos so auf Zellen, dass Ausrichtung und Beschnitt möglichst gut passen. */
export function assign(tree: Node, photos: PhotoInfo[], w: number, h: number, keep: (l: Leaf) => boolean = () => false): Node {
  const { cells } = layoutRects(tree, w, h);
  const kept = new Set(cells.filter((c) => keep(c.leaf)).map((c) => c.leaf.photo));
  const free = cells.filter((c) => !keep(c.leaf)).sort((a, b) => a.rect.w / a.rect.h - b.rect.w / b.rect.h);
  const list = photos.filter((p) => !kept.has(p.id)).sort((a, b) => photoAspect(a) - photoAspect(b));
  const map = new Map<string, PhotoInfo>();
  const adjustOf = new Map(cells.map((c) => [c.leaf.photo, c.leaf.adjust]));
  free.forEach((c, i) => {
    if (list[i]) map.set(c.leaf.id, list[i]!);
  });
  const walk = (n: Node): Node => {
    if (n.t === 'split') return { ...n, kids: n.kids.map(walk) };
    if (keep(n)) return n;
    const p = map.get(n.id);
    if (p?.id === n.photo) return n;
    return { ...n, photo: p?.id ?? null, crop: { zoom: 1, fx: p?.fx ?? 0.5, fy: p?.fy ?? 0.45, rot: 0, flip: false }, adjust: adjustOf.get(p?.id ?? null) ?? newAdjust() };
  };
  return walk(tree);
}

/** Neu mischen: angepinnte Zellen bleiben exakt stehen, die freien Bereiche werden neu aufgeteilt. */
export function reshuffle(tree: Node, photos: PhotoInfo[], opt: GenerateOptions): Node {
  const old = leaves(tree);
  const adjustOf = new Map(old.map((l) => [l.photo, l.adjust]));
  const keepAdjust = (n: Node): Node =>
    n.t === 'split' ? { ...n, kids: n.kids.map(keepAdjust) } : n.pinned ? n : { ...n, adjust: adjustOf.get(n.photo) ?? n.adjust };
  if (!old.some((l) => l.pinned)) return keepAdjust(generate(photos, opt).tree);

  const r = rng(opt.seed);
  const pinned = new Set(old.filter((l) => l.pinned).map((l) => l.photo));
  const free = photos.filter((p) => !pinned.has(p.id));
  const hasPin = (n: Node) => leaves(n).some((l) => l.pinned);
  const { cells } = layoutRects(tree, opt.w, opt.h, opt.gap, opt.margin);
  const rectOf = new Map(cells.map((c) => [c.leaf.id, c.rect]));
  const box = (nodes: Node[]) => {
    const rs = nodes.flatMap(leaves).map((l) => rectOf.get(l.id)!);
    const x = Math.min(...rs.map((q) => q.x)), y = Math.min(...rs.map((q) => q.y));
    return { w: Math.max(...rs.map((q) => q.x + q.w)) - x, h: Math.max(...rs.map((q) => q.y + q.h)) - y };
  };

  const attempt = (): Node => {
    const pool = shuffle(r, free);
    let used = 0;
    const region = (nodes: Node[]): Node => {
      const size = nodes.flatMap(leaves).length;
      const list = pool.slice(used, used + size);
      used += size;
      const b = box(nodes);
      if (list.length === 1) return leaf(list[0]);
      let best: Built | undefined;
      for (let i = 0; i < 30; i++) {
        const c = guillotine(r, shuffle(r, list), (b.w / b.h) * (0.85 + r() * 0.3));
        if (!best || Math.abs(Math.log(c.a / (b.w / b.h))) < Math.abs(Math.log(best.a / (b.w / b.h)))) best = c;
      }
      return best!.node;
    };
    const walk = (n: Node): Node => {
      if (n.t === 'leaf') return n.pinned ? n : region([n]);
      if (!hasPin(n)) return region([n]);
      const kids: Node[] = [];
      const ratios: number[] = [];
      let run: number[] = [];
      const flush = () => {
        if (!run.length) return;
        const group = run.map((i) => n.kids[i]!);
        kids.push(region(group));
        // Die Abstände innerhalb des Bereichs zählen zu seiner Länge
        ratios.push(run.reduce((s, i) => s + n.ratios[i]!, 0));
        run = [];
      };
      const groups: { nodes: number[]; pin: boolean }[] = [];
      n.kids.forEach((k, i) => {
        const pin = hasPin(k);
        const last = groups[groups.length - 1];
        if (!pin && last && !last.pin) last.nodes.push(i);
        else groups.push({ nodes: [i], pin });
      });
      const unit = Math.min(opt.w, opt.h);
      const g = (opt.gap ?? 0) * unit;
      const own = box([n]);
      const total = (n.dir === 'row' ? own.w : own.h) - g * (n.kids.length - 1);
      const newTotal = (n.dir === 'row' ? own.w : own.h) - g * (groups.length - 1);
      for (const group of groups) {
        if (group.pin) {
          const i = group.nodes[0]!;
          kids.push(walk(n.kids[i]!));
          ratios.push(n.ratios[i]!);
        } else {
          run = group.nodes;
          flush();
          const extra = (group.nodes.length - 1) * g;
          ratios[ratios.length - 1] = (ratios[ratios.length - 1]! * total + extra) / total;
        }
      }
      if (kids.length === 1) return kids[0]!;
      const scaled = ratios.map((v) => (v * total) / newTotal);
      const s: Split = { ...n, kids, ratios: scaled };
      return s;
    };
    return walk(tree);
  };

  let best: { tree: Node; cost: number } | undefined;
  const results: { tree: Node; cost: number }[] = [];
  for (let i = 0; i < 80; i++) {
    const t = attempt();
    const q = quality(t, photos, opt.w, opt.h, opt.gap, opt.margin);
    const c = { tree: t, cost: q.meanCrop + q.maxCrop * 0.4 + q.orientation * 1.2 + Math.max(0, q.maxCrop - CROP_LIMIT) * 2 };
    results.push(c);
    if (!best || c.cost < best.cost) best = c;
  }
  const good = results.filter((c) => c.cost <= best!.cost + 0.08);
  return keepAdjust(good[Math.floor(r() * good.length)]!.tree);
}

/** Vorhandene Struktur an ein neues Format anpassen: Teilungsrichtungen drehen, Fotos neu zuordnen. */
export function adapt(tree: Node, photos: PhotoInfo[], w: number, h: number): Node {
  const flip = (n: Node, level: (depth: number) => boolean, depth = 0): Node =>
    n.t === 'leaf' ? n : { ...n, dir: level(depth) ? (n.dir === 'row' ? 'col' : 'row') : n.dir, kids: n.kids.map((k) => flip(k, level, depth + 1)) };
  const variants = [tree, flip(tree, () => true), flip(tree, (d) => d === 0), flip(tree, (d) => d > 0)];
  let best: { tree: Node; cost: number } | undefined;
  for (const v of variants) {
    const t = assign(v, photos, w, h, (l) => l.pinned);
    const q = quality(t, photos, w, h);
    const cost = q.meanCrop + q.maxCrop * 0.4 + q.orientation * 1.2 + (v === tree ? -0.02 : 0);
    if (!best || cost < best.cost) best = { tree: t, cost };
  }
  return best!.tree;
}
