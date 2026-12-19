import { useState } from 'preact/hooks';
import type { Look, Project } from '../../model/types.ts';
import { TEXTURES } from '../../render/draw.ts';
import { Segmented, Slider } from '../common.tsx';
import type { Edit } from '../EditorCanvas.tsx';

export const COLORS = ['#ffffff', '#f4f1ea', '#e4e4e1', '#8b8d8f', '#2b2d30', '#000000', '#e9d8cf', '#c98a6b', '#8c3b32', '#d6b25e', '#b9c7b4', '#4f6b58', '#1d5a49', '#aebfcb', '#35506b'];

export function FramePanel({ project, edit, urls }: { project: Project; edit: Edit; urls: Map<string, string> }) {
  const [tab, setTab] = useState<'sizes' | 'color' | 'photo' | 'texture'>('sizes');
  const look = project.look;
  const set = (patch: Partial<Look>) => edit.change((p) => ({ ...p, look: { ...p.look, ...patch } }));
  const pick = (background: Look['background']) => {
    edit.begin();
    set({ background });
    edit.end();
  };
  const slider = (label: string, key: 'gap' | 'margin' | 'radius', max: number) => (
    <Slider label={label} min={0} max={100} value={(look[key] / max) * 100} onStart={edit.begin} onInput={(v) => set({ [key]: (v / 100) * max })} onEnd={edit.end} />
  );
  return (
    <>
      <Segmented label="Rahmen" value={tab} onChange={setTab} options={[['sizes', 'Abstände'], ['color', 'Farbe'], ['photo', 'Foto'], ['texture', 'Struktur']]} />
      {tab === 'sizes' && (
        <div>
          {slider('Abstand', 'gap', 0.07)}
          {slider('Außenrand', 'margin', 0.12)}
          {slider('Ecken', 'radius', 0.1)}
        </div>
      )}
      {tab === 'color' && (
        <div class="strip swatches">
          <label class="swatch picker" aria-label="Eigene Farbe">
            <input type="color" value={look.background.type === 'color' ? look.background.color : '#ffffff'} onInput={(e) => set({ background: { type: 'color', color: e.currentTarget.value } })} />
          </label>
          {COLORS.map((c) => (
            <button class="swatch" style={{ background: c }} aria-label={`Farbe ${c}`} aria-pressed={look.background.type === 'color' && look.background.color === c} onClick={() => pick({ type: 'color', color: c })} />
          ))}
        </div>
      )}
      {tab === 'photo' && (
        <>
          <div class="strip swatches">
            {project.photos.map((x, i) => (
              <button class="swatch photo" aria-label={`Foto ${i + 1} weichgezeichnet`} aria-pressed={look.background.type === 'blur' && look.background.photo === x.id} style={{ backgroundImage: urls.has(x.id) ? `url(${urls.get(x.id)})` : undefined }} onClick={() => pick({ type: 'blur', photo: x.id })} />
            ))}
          </div>
          <p class="hint">Sichtbar in Abständen und Außenrand.</p>
        </>
      )}
      {tab === 'texture' && (
        <div class="strip swatches">
          {TEXTURES.map((t) => (
            <button class="chip" aria-pressed={look.background.type === 'texture' && look.background.name === t.id} onClick={() => pick({ type: 'texture', name: t.id })}>
              <i style={{ background: t.base }} />{t.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
