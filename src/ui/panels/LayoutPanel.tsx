import { useEffect, useMemo, useRef } from 'preact/hooks';
import { assign } from '../../layout/generate.ts';
import { parseTemplate, templatesFor } from '../../layout/templates.ts';
import { leaves } from '../../layout/tree.ts';
import type { Project, Style } from '../../model/types.ts';
import { Previews } from '../../media/cache.ts';
import { drawProject } from '../../render/draw.ts';
import { Icon } from '../icons.tsx';
import { dims } from '../project.ts';

const STYLES: [Style, string][] = [['auto', 'Automatisch'], ['grid', 'Raster'], ['mixed', 'Gemischt'], ['hero', 'Hauptbild'], ['rows', 'Zeilen'], ['columns', 'Spalten']];

export function Mini({ project, previews, version, size }: { project: Project; previews: Previews; version: number; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const s = size / Math.max(project.format.w, project.format.h);
  const w = Math.round(project.format.w * s), h = Math.round(project.format.h * s);
  useEffect(() => {
    const c = ref.current!;
    c.width = w * 2;
    c.height = h * 2;
    drawProject(c.getContext('2d')!, project, c.width, c.height, (l) => previews.get(l.photo!, l.adjust), (id) => previews.get(id));
  }, [project, version, w, h]);
  return <canvas ref={ref} style={{ width: `${w}px`, height: `${h}px` }} />;
}

interface Props {
  project: Project;
  thumbs: Previews;
  version: number;
  onStyle(s: Style): void;
  onTemplate(tree: Project['tree']): void;
  onAdd(): void;
}

export function LayoutPanel({ project, thumbs, version, onStyle, onTemplate, onAdd }: Props) {
  const templates = useMemo(() => {
    const { w, h } = dims(project.format);
    return templatesFor(project.photos.length).map((t) => assign(parseTemplate(t), project.photos, w, h));
  }, [project.photos, project.format]);
  return (
    <>
      <div class="chips" role="group" aria-label="Zufallsstil">
        {STYLES.map(([id, label]) => (
          <button class="chip" aria-pressed={project.mode === 'random' && project.style === id && !leaves(project.tree).some((l) => l.pinned)} onClick={() => onStyle(id)}>{label}</button>
        ))}
      </div>
      <div class="strip" role="group" aria-label="Vorlagen">
        <button class="tile add" onClick={onAdd} disabled={project.photos.length >= 30}>
          <span class="addbox"><Icon name="plus" /></span>
          <small>Foto dazu</small>
        </button>
        {templates.map((tree, i) => (
          <button class="tile" data-testid="template" aria-label={`Vorlage ${i + 1}`} onClick={() => onTemplate(tree)}>
            <Mini project={{ ...project, tree, texts: [] }} previews={thumbs} version={version} size={72} />
          </button>
        ))}
      </div>
    </>
  );
}
