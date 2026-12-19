import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { addLeaf, leaf, leaves, mapLeaves, removeLeaf } from '../layout/tree.ts';
import { assign } from '../layout/generate.ts';
import { newAdjust, newCrop, type Leaf, type Project, type Style } from '../model/types.ts';
import { Previews } from '../media/cache.ts';
import { importPhotos } from '../media/import.ts';
import { loadFonts } from '../render/export.ts';
import { getBlob, saveProject } from '../store/db.ts';
import { useBack } from './back.ts';
import { flag, pickFiles, Slider } from './common.tsx';
import { EditorCanvas, type Edit } from './EditorCanvas.tsx';
import { ExportSheet } from './ExportSheet.tsx';
import { Icon } from './icons.tsx';
import { FilterPanel } from './panels/FilterPanel.tsx';
import { FormatPanel } from './panels/FormatPanel.tsx';
import { FramePanel } from './panels/FramePanel.tsx';
import { LayoutPanel } from './panels/LayoutPanel.tsx';
import { TextPanel } from './panels/TextPanel.tsx';
import { dims, remix, saveThumbnail } from './project.ts';

type Tool = 'layout' | 'format' | 'frame' | 'filter' | 'text';
const TOOLS: [Tool, string][] = [['layout', 'Layout'], ['format', 'Format'], ['frame', 'Rahmen'], ['filter', 'Filter'], ['text', 'Text']];

const COACH = [
  { at: 'mix', text: 'Gefällt dir die Anordnung nicht? Mische sie neu.' },
  { at: 'board', text: 'Tippen wählt ein Foto, Ziehen tauscht es. Zwei Finger zoomen.' },
  { at: 'tools', text: 'Format, Rahmen, Filter und Text findest du hier.' },
];

export function Editor({ initial, startTool, onClose, onNotice }: { initial: Project; startTool: Tool | null; onClose(): void; onNotice(t: string): void }) {
  const [project, setProject] = useState(initial);
  const current = useRef(project);
  current.current = project;
  const past = useRef<Project[]>([]);
  const future = useRef<Project[]>([]);
  const snapshot = useRef<Project | null>(null);
  const [tool, setTool] = useState<Tool | null>(startTool);
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedText, setSelectedText] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState('');
  const [coach, setCoach] = useState(flag.get('coach') ? -1 : 0);
  const [urls, setUrls] = useState(new Map<string, string>());

  const bump = useRef(0);
  const redraw = () => {
    cancelAnimationFrame(bump.current);
    bump.current = requestAnimationFrame(() => setVersion((v) => v + 1));
  };
  const previews = useMemo(() => new Previews('prev', redraw), []);
  const thumbs = useMemo(() => new Previews('thumb', redraw), []);

  const apply = (next: Project) => {
    current.current = next;
    setProject(next);
  };
  // Änderungen ohne begin() (Rad, Farbwähler, Tippen) werden nach kurzer Ruhe zu einem Schritt
  const idle = useRef(0);
  const edit: Edit = useMemo(() => ({
    begin() {
      if (idle.current) this.end();
      snapshot.current ??= current.current;
    },
    change(fn) {
      if (!snapshot.current || idle.current) {
        snapshot.current ??= current.current;
        clearTimeout(idle.current);
        idle.current = window.setTimeout(() => this.end(), 500);
        future.current = [];
      }
      apply(fn(current.current));
    },
    end() {
      clearTimeout(idle.current);
      idle.current = 0;
      const before = snapshot.current;
      snapshot.current = null;
      if (before && before !== current.current) {
        past.current = [...past.current.slice(-49), before];
        future.current = [];
        redraw();
      }
    },
  }), []);
  const commit = (next: Project) => {
    edit.begin();
    edit.change(() => next);
    edit.end();
  };
  const undo = () => {
    edit.end();
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(current.current);
    apply(prev);
  };
  const redo = () => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(current.current);
    apply(next);
  };

  // Automatisch speichern, immer nacheinander
  const dirty = useRef(false);
  const saving = useRef(Promise.resolve());
  const flush = () =>
    (saving.current = saving.current.then(async () => {
      if (!dirty.current) return;
      dirty.current = false;
      try {
        const p = { ...current.current, updated: Date.now() };
        await saveProject(p);
        await saveThumbnail(p, thumbs);
      } catch (e) {
        console.warn(e);
        dirty.current = true;
        onNotice('Speichern fehlgeschlagen. Ist der Speicher des Geräts voll?');
      }
    }));
  useEffect(() => {
    // Bloßes Öffnen ändert nichts
    if (project === initial) return;
    dirty.current = true;
    const t = setTimeout(flush, 600);
    return () => clearTimeout(t);
  }, [project]);
  useEffect(() => {
    const hide = () => {
      if (dirty.current) void saveProject({ ...current.current, updated: Date.now() });
    };
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
      }
    };
    addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', hide);
    addEventListener('keydown', key);
    loadFonts().then(redraw);
    return () => {
      removeEventListener('pagehide', hide);
      document.removeEventListener('visibilitychange', hide);
      removeEventListener('keydown', key);
      previews.dispose();
      thumbs.dispose();
    };
  }, []);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const map = new Map<string, string>();
      for (const p of project.photos) {
        const b = await getBlob(p.id, 'thumb');
        if (b) map.set(p.id, URL.createObjectURL(b));
      }
      if (alive) setUrls(map);
    })();
    return () => {
      alive = false;
    };
  }, [project.photos]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  const all = leaves(project.tree);
  const sel = all.find((l) => l.id === selected);
  useEffect(() => {
    if (selected && !sel) setSelected(null);
  }, [project.tree]);

  const patchLeaf = (fn: (l: Leaf) => Leaf) => edit.change((p) => ({ ...p, tree: mapLeaves(p.tree, (l) => (l.id === selected ? fn(l) : l)) }));
  const onLeaf = (fn: (l: Leaf) => Leaf) => {
    edit.begin();
    patchLeaf(fn);
    edit.end();
  };

  const removeSelected = () => {
    if (!sel || all.length <= 1) return;
    const tree = removeLeaf(project.tree, sel.id)!;
    const bg = project.look.background;
    commit({
      ...project,
      tree,
      edited: true,
      photos: project.photos.filter((x) => x.id !== sel.photo),
      look: bg.type === 'blur' && bg.photo === sel.photo ? { ...project.look, background: { type: 'color', color: '#ffffff' } } : project.look,
    });
    setSelected(null);
  };

  const importInto = (files: File[], use: (photos: Project['photos']) => void) => {
    setBusy('Foto wird geladen …');
    void importPhotos(files, project.photos.length + files.length, () => {}).then(({ photos }) => {
      setBusy('');
      if (!photos.length) return onNotice('Dieses Bildformat kann der Browser nicht öffnen.');
      use(photos);
    });
  };
  const replace = () => {
    const target = sel;
    if (!target) return;
    pickFiles(false, (files) => importInto(files, ([info]) => {
      const p = current.current;
      const bg = p.look.background;
      commit({
        ...p,
        edited: true,
        photos: p.photos.map((x) => (x.id === target.photo ? info! : x)),
        tree: mapLeaves(p.tree, (l) => (l.photo === target.photo ? { ...l, photo: info!.id, crop: newCrop(info), adjust: newAdjust() } : l)),
        look: bg.type === 'blur' && bg.photo === target.photo ? { ...p.look, background: { type: 'blur', photo: info!.id } } : p.look,
      });
    }));
  };
  const add = () =>
    pickFiles(true, (files) => importInto(files.slice(0, 30 - project.photos.length), (infos) => {
      let p = current.current;
      const { w, h } = dims(p.format);
      for (const info of infos) p = { ...p, photos: [...p.photos, info], tree: addLeaf(p.tree, leaf(info), w, h) };
      if (p.mode === 'random' && !leaves(p.tree).some((l) => l.pinned)) p = remix(p);
      else p = { ...p, edited: true, tree: assign(p.tree, p.photos, w, h, (l) => l.pinned || !infos.some((i) => i.id === l.photo)) };
      commit(p);
    }));

  const nextCoach = () => {
    const n = coach + 1;
    if (n >= COACH.length) {
      flag.set('coach');
      setCoach(-1);
    } else setCoach(n);
  };
  const bubble = (at: string) => {
    const c = COACH[coach];
    if (!c || c.at !== at || exporting) return null;
    return (
      <button class={`coach coach-${at}`} data-testid="coach" onClick={nextCoach}>
        {c.text}
        <b>{coach + 1 < COACH.length ? 'Weiter' : 'Verstanden'}</b>
      </button>
    );
  };

  const openTool = (t: Tool) => {
    setTool(tool === t ? null : t);
    setSelectedText(null);
    if (t !== 'filter') setSelected(null);
  };
  const close = async () => {
    edit.end();
    await flush();
    onClose();
  };

  const showCellPanel = sel && tool !== 'filter';

  // Zurück-Taste: erst Auswahl bzw. Werkzeug schließen, dann zur Übersicht
  useBack(true, () => void close());
  useBack(!!tool, () => setTool(null));
  useBack(!!selected, () => setSelected(null));

  return (
    <div class="editor">
      <header class="bar">
        <button class="iconbtn" aria-label="Zur Übersicht" data-testid="back" onClick={close}><Icon name="back" /></button>
        <div class="history">
          <button class="iconbtn" aria-label="Rückgängig" disabled={!past.current.length} onClick={undo}><Icon name="undo" /></button>
          <button class="iconbtn" aria-label="Wiederholen" disabled={!future.current.length} onClick={redo}><Icon name="redo" /></button>
        </div>
        <button class="btn small" data-testid="export" onClick={() => setExporting(true)}>Sichern</button>
      </header>

      <div class="work">
        <EditorCanvas
          project={project}
          previews={previews}
          version={version}
          edit={edit}
          selected={selected}
          selectedText={selectedText}
          handles={project.mode === 'manual' || tool === 'layout'}
          onSelect={(id) => { setSelected(id); setSelectedText(null); }}
          onSelectText={(id) => { setSelectedText(id); if (id) { setTool('text'); setSelected(null); } }}
        />
        {busy && <p class="busy" role="status">{busy}</p>}
        {bubble('board')}
      </div>

      <footer class="dock">
        {showCellPanel ? (
          <section class="panel" aria-label="Foto bearbeiten">
            <div class="actions">
              <button class="action" aria-pressed={sel.pinned} onClick={() => onLeaf((l) => ({ ...l, pinned: !l.pinned }))}><Icon name="pin" />{sel.pinned ? 'Lösen' : 'Anpinnen'}</button>
              <button class="action" onClick={replace}><Icon name="replace" />Ersetzen</button>
              <button class="action" onClick={() => onLeaf((l) => ({ ...l, crop: { ...l.crop, rot: ((l.crop.rot + 90) % 360) as 0 | 90 | 180 | 270, fx: 0.5, fy: 0.5 } }))}><Icon name="rotate" />Drehen</button>
              <button class="action" onClick={() => onLeaf((l) => ({ ...l, crop: { ...l.crop, flip: !l.crop.flip, fx: 1 - l.crop.fx } }))}><Icon name="flip" />Spiegeln</button>
              <button class="action" onClick={() => onLeaf((l) => ({ ...l, crop: newCrop(project.photos.find((x) => x.id === l.photo)) }))}><Icon name="reset" />Zurück&shy;setzen</button>
              <button class="action" onClick={removeSelected} disabled={all.length <= 1}><Icon name="trash" />Entfernen</button>
            </div>
            <Slider label="Zoom" min={100} max={400} value={sel.crop.zoom * 100} show={`${Math.round(sel.crop.zoom * 100)} %`} onStart={edit.begin} onInput={(v) => patchLeaf((l) => ({ ...l, crop: { ...l.crop, zoom: v / 100 } }))} onEnd={edit.end} />
          </section>
        ) : tool ? (
          <section class="panel" aria-label={TOOLS.find((t) => t[0] === tool)![1]}>
            {tool === 'layout' && (
              <LayoutPanel
                project={project}
                thumbs={thumbs}
                version={version}
                onStyle={(s: Style) => commit(remix(project, s))}
                onTemplate={(tree) => commit({ ...project, mode: 'manual', edited: true, tree: mapLeaves(tree, (l) => ({ ...l, adjust: all.find((o) => o.photo === l.photo)?.adjust ?? l.adjust })) })}
                onAdd={add}
              />
            )}
            {tool === 'format' && <FormatPanel project={project} thumbs={thumbs} version={version} onPick={(p) => commit({ ...current.current, format: p.format, tree: p.tree })} />}
            {tool === 'frame' && <FramePanel project={project} edit={edit} urls={urls} />}
            {tool === 'filter' && <FilterPanel previews={previews} project={project} edit={edit} thumbs={thumbs} version={version} selected={selected} />}
            {tool === 'text' && <TextPanel project={project} edit={edit} selected={selectedText} onSelect={setSelectedText} />}
          </section>
        ) : null}

        {project.mode === 'random' && !showCellPanel && (!tool || tool === 'layout' || tool === 'format') && (
          <div class="mixrow">
            {bubble('mix')}
            <button class="btn wide" data-testid="shuffle" disabled={all.every((l) => l.pinned)} onClick={() => commit(remix(project))}><Icon name="shuffle" size={22} />Neu mischen</button>
          </div>
        )}

        <nav class="tools" aria-label="Werkzeuge">
          {bubble('tools') ?? (project.mode !== 'random' && coach === 0 ? <button class="coach coach-tools" data-testid="coach" onClick={nextCoach}>Vorlagen findest du unter „Layout“.<b>Weiter</b></button> : null)}
          {TOOLS.map(([id, label]) => (
            <button class="tool" data-testid={`tool-${id}`} aria-pressed={tool === id && !showCellPanel} onClick={() => openTool(id)}>
              <Icon name={id} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </footer>
      {exporting && <ExportSheet project={project} onClose={() => setExporting(false)} />}
    </div>
  );
}
