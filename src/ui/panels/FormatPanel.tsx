import { useEffect, useState } from 'preact/hooks';
import { FORMATS, type Format, type Project } from '../../model/types.ts';
import { Previews } from '../../media/cache.ts';
import { reformat } from '../project.ts';
import { Mini } from './LayoutPanel.tsx';

interface Props { project: Project; thumbs: Previews; version: number; onPick(p: Project): void }

export function FormatPanel({ project, thumbs, version, onPick }: Props) {
  const custom = project.format.key === 'custom';
  const [open, setOpen] = useState(custom);
  const [cw, setW] = useState(custom ? project.format.w : 1200);
  const [ch, setH] = useState(custom ? project.format.h : 1600);
  const [list, setList] = useState<{ label: string; p: Project }[]>([]);

  // Nacheinander berechnen, damit die Oberfläche bei vielen Fotos flüssig bleibt
  useEffect(() => {
    let i = 0;
    let timer = 0;
    const out: { label: string; p: Project }[] = [];
    const step = () => {
      const { label, ...format } = FORMATS[i]!;
      out.push({ label, p: format.key === project.format.key ? project : reformat(project, format) });
      setList(out.slice());
      if (++i < FORMATS.length) timer = window.setTimeout(step, 0);
    };
    timer = window.setTimeout(step, 0);
    return () => clearTimeout(timer);
  }, [project.tree, project.format, project.look, project.photos]);

  const applyCustom = () => {
    const ok = (v: number) => Math.min(8000, Math.max(100, Math.round(v) || 100));
    const w = ok(cw);
    const h = ok(Math.min(cw * 4, Math.max(cw / 4, ch)));
    setW(w);
    setH(h);
    const format: Format = { key: 'custom', w, h };
    onPick(reformat(project, format));
  };

  return (
    <>
      <div class="strip formats" role="radiogroup" aria-label="Format">
        {list.map(({ label, p }) => (
          <button class="tile" role="radio" aria-checked={p.format.key === project.format.key} data-testid={`format-${p.format.key}`} onClick={() => onPick(p)}>
            <span class="minibox"><Mini project={{ ...p, look: project.look }} previews={thumbs} version={version} size={76} /></span>
            <small>{label}</small>
          </button>
        ))}
        <button class="tile" role="radio" aria-checked={custom} onClick={() => setOpen(!open)}>
          <span class="minibox"><span class="custombox">?×?</span></span>
          <small>Eigenes</small>
        </button>
      </div>
      {open && (
        <form class="custom" onSubmit={(e) => { e.preventDefault(); applyCustom(); }}>
          <input type="number" inputMode="numeric" aria-label="Breite" value={cw} onInput={(e) => setW(Number(e.currentTarget.value))} />
          <span>×</span>
          <input type="number" inputMode="numeric" aria-label="Höhe" value={ch} onInput={(e) => setH(Number(e.currentTarget.value))} />
          <button class="btn small">Anwenden</button>
        </form>
      )}
    </>
  );
}
