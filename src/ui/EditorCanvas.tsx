import { useEffect, useRef, useState } from 'preact/hooks';
import { layoutRects, moveDivider, type Rect } from '../layout/tree.ts';
import type { Leaf, Project } from '../model/types.ts';
import { Previews } from '../media/cache.ts';
import { drawCell, drawProject, radiusPx, textBounds, visibleRegion } from '../render/draw.ts';
import { isLowMemory } from '../platform.ts';
import { Icon } from './icons.tsx';

export interface Edit {
  begin(): void;
  change(fn: (p: Project) => Project): void;
  end(): void;
}

interface Props {
  project: Project;
  previews: Previews;
  version: number;
  edit: Edit;
  selected: string | null;
  selectedText: string | null;
  handles: boolean;
  onSelect(id: string | null): void;
  onSelectText(id: string | null): void;
}

type Pt = { x: number; y: number };
type Gesture =
  | { kind: 'none' }
  | { kind: 'cell'; id: string; start: Pt; at: Pt; moved: boolean; pan: boolean; fx: number; fy: number }
  | { kind: 'pinch'; id: string; dist: number; mid: Pt; zoom: number; fx: number; fy: number }
  | { kind: 'divider'; split: string; index: number; row: boolean; start: Pt; last: Pt; length: number; moved: boolean }
  | { kind: 'text'; id: string; start: Pt; x: number; y: number };

const px = (v: number) => `${v}px`;
const inside = (p: Pt, r: Rect) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function EditorCanvas(props: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [drag, setDrag] = useState<{ from: string; over: string | null; at: Pt } | null>(null);
  const pointers = useRef(new Map<number, Pt>());
  const gesture = useRef<Gesture>({ kind: 'none' });
  const live = useRef(props);
  live.current = props;

  useEffect(() => {
    const el = stage.current!;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    // Safari-Zoomgesten auf der Arbeitsfläche unterbinden
    const stop = (e: Event) => e.preventDefault();
    for (const t of ['gesturestart', 'gesturechange', 'touchmove']) el.addEventListener(t, stop, { passive: false });
    return () => ro.disconnect();
  }, []);

  const { project: p, previews } = props;
  const scale = Math.max(0, Math.min((box.w - 32) / p.format.w, (box.h - 24) / p.format.h));
  const W = Math.floor(p.format.w * scale);
  const H = Math.floor(p.format.h * scale);
  const layout = layoutRects(p.tree, W, H, p.look.gap, p.look.margin);
  const geo = useRef({ W, H, layout });
  geo.current = { W, H, layout };

  useEffect(() => {
    const c = canvasRef.current!;
    if (!W || !H) return;
    const frame = requestAnimationFrame(() => {
      const dpr = Math.min(isLowMemory ? 1.5 : 2, devicePixelRatio || 1);
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
      }
      const ctx = c.getContext('2d')!;
      ctx.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
      drawProject(ctx, p, W, H, (l) => previews.get(l.photo!, l.adjust), (id) => previews.get(id));
      const accent = getComputedStyle(c).getPropertyValue('--accent');
      const radius = radiusPx(p.look, W, H);
      const cell = (id: string | null) => layout.cells.find((x) => x.leaf.id === id);
      const outline = (r: Rect) => {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 5;
        ctx.strokeRect(r.x + 2.5, r.y + 2.5, r.w - 5, r.h - 5);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3;
        ctx.strokeRect(r.x + 2.5, r.y + 2.5, r.w - 5, r.h - 5);
      };
      if (drag) {
        const from = cell(drag.from);
        const over = cell(drag.over);
        if (from) {
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(from.rect.x, from.rect.y, from.rect.w, from.rect.h);
          if (over && over !== from) outline(over.rect);
          const s = Math.min(1, 110 / Math.max(from.rect.w, from.rect.h));
          const g = { x: drag.at.x - (from.rect.w * s) / 2, y: drag.at.y - (from.rect.h * s) / 2, w: from.rect.w * s, h: from.rect.h * s };
          ctx.globalAlpha = 0.92;
          const img = from.leaf.photo ? previews.get(from.leaf.photo, from.leaf.adjust) : undefined;
          drawCell(ctx, img, from.leaf.crop, g, radius);
          ctx.globalAlpha = 1;
        }
      } else {
        const sel = cell(props.selected);
        if (sel) outline(sel.rect);
      }
      const text = p.texts.find((t) => t.id === props.selectedText);
      if (text) {
        const b = textBounds(ctx, text, W, H);
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = accent;
        ctx.strokeRect(b.x - 6, b.y - 4, b.w + 12, b.h + 8);
        ctx.setLineDash([]);
      }
      c.dataset.ready = String(p.photos.every((x) => previews.get(x.id)));
    });
    return () => cancelAnimationFrame(frame);
  }, [p, W, H, props.version, props.selected, props.selectedText, drag]);

  const point = (e: { clientX: number; clientY: number }): Pt => {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const cellAt = (pt: Pt) => geo.current.layout.cells.find((c) => inside(pt, c.rect));
  const leafById = (id: string) => geo.current.layout.cells.find((c) => c.leaf.id === id);

  const updateLeaf = (id: string, fn: (l: Leaf) => Leaf) =>
    props.edit.change((proj) => {
      const walk = (n: Project['tree']): Project['tree'] => (n.t === 'leaf' ? (n.id === id ? fn(n) : n) : { ...n, kids: n.kids.map(walk) });
      return { ...proj, tree: walk(proj.tree) };
    });

  /** Zoom und Ausschnitt; die Mitte bleibt so begrenzt, dass das Foto die Zelle immer füllt. */
  const applyView = (id: string, zoom: number, fx: number, fy: number, dx: number, dy: number) => {
    const c = leafById(id);
    const info = c && live.current.project.photos.find((x) => x.id === c.leaf.photo);
    if (!c || !info) return;
    const z = clamp(zoom, 1, 6);
    const v = visibleRegion(info.w, info.h, { ...c.leaf.crop, zoom: z, fx, fy }, c.rect.w, c.rect.h);
    const nx = clamp((v.sx + v.sw / 2 - dx / v.scale) / v.rw, v.sw / 2 / v.rw, 1 - v.sw / 2 / v.rw);
    const ny = clamp((v.sy + v.sh / 2 - dy / v.scale) / v.rh, v.sh / 2 / v.rh, 1 - v.sh / 2 / v.rh);
    updateLeaf(id, (l) => ({ ...l, crop: { ...l.crop, zoom: z, fx: nx, fy: ny } }));
  };

  const down = (e: PointerEvent) => {
    if (e.button > 2) return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Zeiger bereits wieder losgelassen
    }
    const pt = point(e);
    pointers.current.set(e.pointerId, pt);
    const g = gesture.current;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [Pt, Pt];
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const c = g.kind === 'cell' ? leafById(g.id) : cellAt(mid);
      if (g.kind === 'divider' || g.kind === 'text') props.edit.end();
      setDrag(null);
      if (!c) return;
      props.edit.begin();
      props.onSelect(c.leaf.id);
      gesture.current = { kind: 'pinch', id: c.leaf.id, dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, mid, zoom: c.leaf.crop.zoom, fx: c.leaf.crop.fx, fy: c.leaf.crop.fy };
      return;
    }
    if (pointers.current.size > 2) return;
    const { W, H, layout } = geo.current;
    const ctx = canvasRef.current!.getContext('2d')!;
    const text = [...live.current.project.texts].reverse().find((t) => {
      const b = textBounds(ctx, t, W, H);
      return inside(pt, { x: b.x - 10, y: b.y - 10, w: b.w + 20, h: b.h + 20 });
    });
    if (text) {
      props.onSelectText(text.id);
      props.edit.begin();
      gesture.current = { kind: 'text', id: text.id, start: pt, x: text.x, y: text.y };
      return;
    }
    const pan = e.altKey || e.shiftKey || e.button === 2;
    const smallest = Math.min(...layout.cells.map((c) => Math.min(c.rect.w, c.rect.h)));
    const reach = Math.min(e.pointerType === 'mouse' ? 7 : 16, smallest / 5);
    const distance = (r: Rect) => Math.hypot(Math.max(r.x - pt.x, 0, pt.x - r.x - r.w), Math.max(r.y - pt.y, 0, pt.y - r.y - r.h));
    const divider = pan ? undefined : layout.dividers.filter((d) => distance(d.rect) <= reach).sort((a, b) => distance(a.rect) - distance(b.rect))[0];
    if (divider) {
      gesture.current = { kind: 'divider', split: divider.split.id, index: divider.index, row: divider.split.dir === 'row', start: pt, last: pt, length: divider.length, moved: false };
      return;
    }
    const c = cellAt(pt);
    if (c) gesture.current = { kind: 'cell', id: c.leaf.id, start: pt, at: pt, moved: false, pan, fx: c.leaf.crop.fx, fy: c.leaf.crop.fy };
  };

  const move = (e: PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    const pt = point(e);
    pointers.current.set(e.pointerId, pt);
    const g = gesture.current;
    if (g.kind === 'pinch' && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()] as [Pt, Pt];
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      applyView(g.id, (g.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / g.dist, g.fx, g.fy, mid.x - g.mid.x, mid.y - g.mid.y);
    } else if (g.kind === 'divider') {
      if (!g.moved) {
        if (Math.hypot(pt.x - g.start.x, pt.y - g.start.y) < 6) return;
        g.moved = true;
        props.edit.begin();
      }
      const delta = (g.row ? pt.x - g.last.x : pt.y - g.last.y) / g.length;
      g.last = pt;
      props.edit.change((proj) => ({ ...proj, edited: true, tree: moveDivider(proj.tree, g.split, g.index, delta) }));
    } else if (g.kind === 'text') {
      const { W, H } = geo.current;
      const x = clamp(g.x + (pt.x - g.start.x) / W, 0.02, 0.98);
      const y = clamp(g.y + (pt.y - g.start.y) / H, 0.02, 0.98);
      props.edit.change((proj) => ({ ...proj, texts: proj.texts.map((t) => (t.id === g.id ? { ...t, x, y } : t)) }));
    } else if (g.kind === 'cell') {
      if (!g.moved && Math.hypot(pt.x - g.start.x, pt.y - g.start.y) < 8) return;
      if (g.pan) {
        if (!g.moved) props.edit.begin();
        g.moved = true;
        const c = leafById(g.id);
        if (c) applyView(g.id, c.leaf.crop.zoom, c.leaf.crop.fx, c.leaf.crop.fy, pt.x - g.at.x, pt.y - g.at.y);
        g.at = pt;
      } else {
        g.moved = true;
        setDrag({ from: g.id, over: cellAt(pt)?.leaf.id ?? null, at: pt });
      }
    }
  };

  const up = (e: PointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    const cancelled = e.type === 'pointercancel';
    if (g.kind === 'pinch') {
      if (pointers.current.size < 2) {
        props.edit.end();
        gesture.current = { kind: 'none' };
      }
      return;
    }
    if (g.kind === 'divider' || g.kind === 'text') props.edit.end();
    if (g.kind === 'divider' && !g.moved && !cancelled) {
      const c = cellAt(g.start);
      if (c) {
        props.onSelectText(null);
        props.onSelect(props.selected === c.leaf.id ? null : c.leaf.id);
      }
    }
    if (g.kind === 'cell') {
      if (g.pan && g.moved) props.edit.end();
      else if (!cancelled && !g.moved) {
        props.onSelectText(null);
        props.onSelect(props.selected === g.id ? null : g.id);
      } else if (!cancelled) {
        const target = cellAt(point(e));
        if (target && target.leaf.id !== g.id) swap(g.id, target.leaf.id);
      }
      setDrag(null);
    }
    gesture.current = { kind: 'none' };
  };

  const swap = (a: string, b: string) => {
    const x = leafById(a)!.leaf;
    const y = leafById(b)!.leaf;
    const content = (l: Leaf) => ({ photo: l.photo, crop: l.crop, adjust: l.adjust, pinned: l.pinned });
    props.edit.begin();
    updateLeaf(x.id, (l) => ({ ...l, ...content(y) }));
    updateLeaf(y.id, (l) => ({ ...l, ...content(x) }));
    props.edit.change((proj) => ({ ...proj, edited: true }));
    props.edit.end();
    props.onSelect(null);
  };

  const wheel = (e: WheelEvent) => {
    const c = cellAt(point(e));
    if (!c) return;
    e.preventDefault();
    applyView(c.leaf.id, c.leaf.crop.zoom * Math.exp(-e.deltaY * 0.002), c.leaf.crop.fx, c.leaf.crop.fy, 0, 0);
  };

  return (
    <div class="stage" ref={stage}>
      <div class="board" style={{ width: px(W), height: px(H) }}>
        <canvas
          ref={canvasRef}
          data-testid="board"
          aria-hidden="true"
          style={{ width: px(W), height: px(H) }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onWheel={wheel}
          onContextMenu={(e) => e.preventDefault()}
        />
        <div class="overlay">
          {layout.cells.map(({ leaf, rect }, i) => (
            <button
              class="cellproxy"
              data-testid="cell"
              data-photo={leaf.photo}
              data-leaf={leaf.id}
              style={{ left: px(rect.x), top: px(rect.y), width: px(rect.w), height: px(rect.h) }}
              aria-pressed={props.selected === leaf.id}
              aria-label={`Foto ${i + 1} von ${layout.cells.length}${leaf.pinned ? ', angepinnt' : ''}`}
              onClick={() => props.onSelect(props.selected === leaf.id ? null : leaf.id)}
            >
              {leaf.pinned && <span class="pinmark"><Icon name="pin" size={14} /></span>}
            </button>
          ))}
          {props.handles && !drag && layout.dividers.map((d) => (
            <span class={`handle ${d.split.dir}`} style={{ left: px(d.rect.x + d.rect.w / 2), top: px(d.rect.y + d.rect.h / 2) }} />
          ))}
        </div>
      </div>
    </div>
  );
}
