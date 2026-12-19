import { useEffect, useState } from 'preact/hooks';
import type { Project } from '../model/types.ts';
import { importPhotos } from '../media/import.ts';
import { applyUpdate, onUpdate } from '../pwa/register.ts';
import { saveProject } from '../store/db.ts';
import { flag, pickFiles, Sheet } from './common.tsx';
import { Editor } from './Editor.tsx';
import { Home, InstallSteps } from './Home.tsx';
import { isStandalone } from '../platform.ts';
import { useInstall } from '../pwa/install.ts';
import { Icon } from './icons.tsx';
import { createProject, saveThumbnail } from './project.ts';
import { Tutorial } from './Tutorial.tsx';
import { Previews } from '../media/cache.ts';

export function App() {
  const [open, setOpen] = useState<{ project: Project; tool: 'layout' | null } | null>(null);
  const [tutorial, setTutorial] = useState(!flag.get('tutorial'));
  const [sheet, setSheet] = useState<'new' | 'settings' | 'install' | null>(null);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [notice, setNotice] = useState('');
  const [update, setUpdate] = useState(false);
  const install = useInstall();

  useEffect(() => onUpdate(() => setUpdate(true)), []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  const start = (mode: 'random' | 'manual') =>
    pickFiles(true, async (all) => {
      setSheet(null);
      if (all.length < 2) return setNotice('Wähle mindestens 2 Fotos aus.');
      const files = all.slice(0, 30);
      setProgress([0, files.length]);
      // Bittet den Browser, die Projekte nicht von selbst zu löschen
      void navigator.storage?.persist?.().catch(() => {});
      try {
        const { photos, failed } = await importPhotos(files, files.length, (n) => setProgress([n, files.length]));
        if (photos.length < 2) return setNotice('Diese Bilder kann der Browser nicht öffnen. Versuche JPG oder PNG.');
        if (all.length > 30) setNotice('Es wurden die ersten 30 Fotos übernommen.');
        else if (failed) setNotice(`${failed} Bild(er) konnten nicht geöffnet werden.`);
        const project = createProject(photos, mode);
        await saveProject(project);
        const thumbs = new Previews('thumb', () => {});
        await saveThumbnail(project, thumbs);
        thumbs.dispose();
        setOpen({ project, tool: mode === 'manual' ? 'layout' : null });
      } catch (e) {
        console.warn(e);
        setNotice('Die Fotos ließen sich nicht speichern. Ist der Speicher voll?');
      } finally {
        setProgress(null);
      }
    });

  return (
    <>
      {open ? (
        <Editor key={open.project.id} initial={open.project} startTool={open.tool} onClose={() => setOpen(null)} onNotice={setNotice} />
      ) : (
        <Home onNew={() => setSheet('new')} onOpen={(project) => setOpen({ project, tool: null })} onSettings={() => setSheet('settings')} />
      )}
      {sheet === 'new' && (
        <Sheet title="Neue Collage" onClose={() => setSheet(null)}>
          <button class="choice" data-testid="mode-random" onClick={() => start('random')}>
            <Icon name="shuffle" />
            <span><b>Zufall</b><small>Fotos wählen, Anordnung entsteht von selbst</small></span>
          </button>
          <button class="choice" data-testid="mode-manual" onClick={() => start('manual')}>
            <Icon name="layout" />
            <span><b>Selbst bauen</b><small>Fotos wählen und eine Vorlage aussuchen</small></span>
          </button>
        </Sheet>
      )}
      {sheet === 'settings' && (
        <Sheet title="Einstellungen" onClose={() => setSheet(null)}>
          <div class="menu">
            <button data-testid="show-tutorial" onClick={() => { setSheet(null); setTutorial(true); }}><Icon name="reset" />Einführung ansehen</button>
            <button onClick={() => { flag.set('coach', false); setSheet(null); setNotice('Die Hinweise erscheinen beim nächsten Öffnen wieder.'); }}><Icon name="check" />Hinweise erneut zeigen</button>
            {!isStandalone() && <button onClick={() => (install ? (setSheet(null), void install()) : setSheet('install'))}><Icon name="addHome" />Als App installieren</button>}
          </div>
          <p class="hint">Alles passiert auf diesem Gerät. Deine Fotos werden nirgends hochgeladen, es gibt kein Tracking.</p>
        </Sheet>
      )}
      {sheet === 'install' && (
        <Sheet title="Als App installieren" onClose={() => setSheet(null)}>
          <InstallSteps />
          <p class="hint">Die App vom Home-Bildschirm hat einen eigenen Speicher. Installiere sie, bevor du Collagen anlegst.</p>
        </Sheet>
      )}
      {tutorial && <Tutorial onDone={() => { flag.set('tutorial'); setTutorial(false); }} />}
      {progress && (
        <div class="backdrop center" role="status">
          <div class="progress">
            <p>Fotos werden vorbereitet</p>
            <progress value={progress[0]} max={progress[1]} />
            <small>{progress[0]} von {progress[1]}</small>
          </div>
        </div>
      )}
      {notice && <div class="toast" role="status">{notice}</div>}
      {update && (
        <div class="toast update" role="status">
          <span>Neue Version verfügbar</span>
          <button onClick={applyUpdate}>Neu laden</button>
        </div>
      )}
    </>
  );
}
