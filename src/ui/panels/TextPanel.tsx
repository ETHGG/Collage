import { uid } from '../../layout/tree.ts';
import type { Project, TextItem } from '../../model/types.ts';
import { FONTS } from '../../render/draw.ts';
import { Slider } from '../common.tsx';
import type { Edit } from '../EditorCanvas.tsx';
import { Icon } from '../icons.tsx';
import { COLORS } from './FramePanel.tsx';

const ALIGN = {
  left: { label: 'linksbündig', icon: 'alignLeft', next: 'center' },
  center: { label: 'zentriert', icon: 'alignCenter', next: 'right' },
  right: { label: 'rechtsbündig', icon: 'alignRight', next: 'left' },
} as const;

interface Props { project: Project; edit: Edit; selected: string | null; onSelect(id: string | null): void }

export function TextPanel({ project, edit, selected, onSelect }: Props) {
  const item = project.texts.find((t) => t.id === selected);
  const commit = (fn: (p: Project) => Project) => {
    edit.begin();
    edit.change(fn);
    edit.end();
  };
  const patch = (v: Partial<TextItem>) => (p: Project) => ({ ...p, texts: p.texts.map((t) => (t.id === selected ? { ...t, ...v } : t)) });
  const add = () => {
    const t: TextItem = { id: uid(), text: 'Dein Text', x: 0.5, y: 0.5, size: 0.08, color: '#ffffff', font: 'fraunces', align: 'center' };
    commit((p) => ({ ...p, texts: [...p.texts, t] }));
    onSelect(t.id);
  };
  if (!item) {
    return (
      <div class="empty-panel">
        <button class="btn" onClick={add}><Icon name="plus" size={20} />Text hinzufügen</button>
        {project.texts.length > 0 && <p class="hint">Tippe auf einen Text, um ihn zu ändern.</p>}
      </div>
    );
  }
  return (
    <>
      <div class="row">
        <input class="textfield" type="text" aria-label="Text" value={item.text} onFocus={edit.begin} onInput={(e) => edit.change(patch({ text: e.currentTarget.value }))} onBlur={edit.end} />
        <button class="iconbtn" aria-label="Text löschen" onClick={() => { commit((p) => ({ ...p, texts: p.texts.filter((t) => t.id !== item.id) })); onSelect(null); }}><Icon name="trash" /></button>
        <button class="iconbtn" aria-label="Fertig" onClick={() => onSelect(null)}><Icon name="check" /></button>
      </div>
      <div class="strip chips">
        <button class="chip" aria-label={`Ausrichtung: ${ALIGN[item.align].label}`} onClick={() => commit(patch({ align: ALIGN[item.align].next }))}>
          <Icon name={ALIGN[item.align].icon} size={20} />
        </button>
        {FONTS.map((f) => (
          <button class="chip" style={{ fontFamily: `"${f.css}"`, fontWeight: f.weight }} aria-pressed={item.font === f.id} onClick={() => commit(patch({ font: f.id }))}>{f.label}</button>
        ))}
      </div>
      <div class="strip swatches">
        <label class="swatch picker" aria-label="Eigene Textfarbe">
          <input type="color" value={item.color} onInput={(e) => edit.change(patch({ color: e.currentTarget.value }))} />
        </label>
        {COLORS.map((c) => (
          <button class="swatch" style={{ background: c }} aria-label={`Textfarbe ${c}`} aria-pressed={item.color === c} onClick={() => commit(patch({ color: c }))} />
        ))}
      </div>
      <Slider label="Größe" min={3} max={30} value={item.size * 100} onStart={edit.begin} onInput={(v) => edit.change(patch({ size: v / 100 }))} onEnd={edit.end} />
    </>
  );
}
