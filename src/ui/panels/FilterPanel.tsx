import { useEffect, useRef, useState } from 'preact/hooks';
import { leaves, mapLeaves } from '../../layout/tree.ts';
import { newAdjust, type Adjust, type Project } from '../../model/types.ts';
import { Previews } from '../../media/cache.ts';
import { drawCell } from '../../render/draw.ts';
import { filterCanvas, FILTERS } from '../../render/filters.ts';
import { Segmented, Slider } from '../common.tsx';
import type { Edit } from '../EditorCanvas.tsx';

function Sample({ filter, photo, thumbs, version }: { filter: string; photo: string; thumbs: Previews; version: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    c.width = c.height = 120;
    // Direkt auf dem kleinen Bild rechnen statt je Filter eine ganze Fassung vorzuhalten
    const img = thumbs.get(photo);
    if (!img) return;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    drawCell(ctx, img, { zoom: 1, fx: 0.5, fy: 0.45, rot: 0, flip: false }, { x: 0, y: 0, w: 120, h: 120 }, 0);
    filterCanvas(c, { filter, brightness: 0, contrast: 0, saturation: 0 });
  }, [filter, photo, version]);
  return <canvas ref={ref} />;
}

export function FilterPanel({ project, edit, previews, thumbs, version, selected }: { project: Project; edit: Edit; previews: Previews; thumbs: Previews; version: number; selected: string | null }) {
  useEffect(() => () => void (previews.fast = false), []);
  const [scope, setScope] = useState<'all' | 'one'>(selected ? 'one' : 'all');
  const [tab, setTab] = useState<'filter' | 'tune'>('filter');
  useEffect(() => {
    if (selected) setScope('one');
  }, [selected]);
  const all = leaves(project.tree);
  const target = scope === 'one' ? all.find((l) => l.id === selected) : undefined;
  const current: Adjust = target?.adjust ?? all[0]?.adjust ?? newAdjust();
  const waiting = scope === 'one' && !target;
  const set = (patch: Partial<Adjust>) =>
    edit.change((p) => ({ ...p, tree: mapLeaves(p.tree, (l) => (scope === 'all' || l.id === selected ? { ...l, adjust: { ...l.adjust, ...patch } } : l)) }));
  const slider = (label: string, key: 'brightness' | 'contrast' | 'saturation') => (
    <Slider label={label} min={-100} max={100} value={current[key]} onStart={() => { previews.fast = true; edit.begin(); }} onInput={(v) => set({ [key]: v })} onEnd={() => { previews.fast = false; edit.end(); }} />
  );
  const photo = target?.photo ?? all[0]?.photo;
  return (
    <>
      <div class="row">
        <Segmented label="Anwenden auf" value={scope} onChange={setScope} options={[['all', 'Alle Fotos'], ['one', 'Ein Foto']]} />
        <Segmented label="Art" value={tab} onChange={setTab} options={[['filter', 'Filter'], ['tune', 'Anpassen']]} />
      </div>
      {waiting ? (
        <p class="hint">Tippe auf ein Foto in der Collage.</p>
      ) : tab === 'filter' ? (
        <div class="strip" role="radiogroup" aria-label="Filter">
          {FILTERS.map((f) => (
            <button class="tile filter" role="radio" aria-checked={current.filter === f.id} onClick={() => { edit.begin(); set({ filter: f.id }); edit.end(); }}>
              {photo && <Sample filter={f.id} photo={photo} thumbs={thumbs} version={version} />}
              <small>{f.label}</small>
            </button>
          ))}
        </div>
      ) : (
        <div>
          {slider('Helligkeit', 'brightness')}
          {slider('Kontrast', 'contrast')}
          {slider('Sättigung', 'saturation')}
        </div>
      )}
    </>
  );
}
