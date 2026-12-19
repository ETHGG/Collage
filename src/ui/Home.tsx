import { useEffect, useState } from 'preact/hooks';
import { uid } from '../layout/tree.ts';
import type { Project } from '../model/types.ts';
import { deleteProject, getBlob, listProjects, putBlob, saveProject } from '../store/db.ts';
import { flag, Sheet } from './common.tsx';
import { Icon } from './icons.tsx';
import { isIos, isIosSafari, isStandalone } from '../platform.ts';
import { useInstall } from '../pwa/install.ts';

export function InstallSteps() {
  return (
    <ol class="steps">
      {isIos ? (
        <>
          <li><Icon name="share" />Tippe in Safari auf „Teilen“.</li>
          <li><Icon name="addHome" />Wähle „Zum Home-Bildschirm“.</li>
        </>
      ) : (
        <>
          <li><Icon name="more" />Öffne das Menü deines Browsers.</li>
          <li><Icon name="addHome" />Wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.</li>
        </>
      )}
      <li><Icon name="check" />Tippe auf „Hinzufügen“ oder „Installieren“.</li>
    </ol>
  );
}

export function Home({ onNew, onOpen, onSettings }: { onNew(): void; onOpen(p: Project): void; onSettings(): void }) {
  const [list, setList] = useState<{ p: Project; url?: string }[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [menu, setMenu] = useState<Project | null>(null);
  const [view, setView] = useState<'menu' | 'rename' | 'delete'>('menu');
  const [name, setName] = useState('');
  const [hint, setHint] = useState(!isStandalone() && !flag.get('installHint'));
  const install = useInstall();

  const load = async () => {
    const projects = await listProjects().catch((e) => {
      console.warn(e);
      return null;
    });
    setFailed(!projects);
    if (!projects) return;
    const next = await Promise.all(projects.map(async (p) => {
      const blob = await getBlob(p.id, 'thumb').catch(() => undefined);
      return { p, url: blob && URL.createObjectURL(blob) };
    }));
    setList(next);
  };
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => () => list?.forEach((x) => x.url && URL.revokeObjectURL(x.url)), [list]);

  const done = async () => {
    setMenu(null);
    await load();
  };
  const duplicate = async (p: Project) => {
    const copy: Project = { ...p, id: uid(), name: `${p.name} Kopie`, updated: Date.now(), created: Date.now() };
    const thumb = await getBlob(p.id, 'thumb');
    if (thumb) await putBlob(copy.id, 'thumb', thumb);
    await saveProject(copy);
    await done();
  };

  return (
    <div class="home">
      <header class="bar large">
        <h1>Collage</h1>
        <button class="iconbtn" aria-label="Einstellungen" data-testid="settings" onClick={onSettings}><Icon name="settings" /></button>
      </header>
      <main>
        {hint && (isIosSafari || install) && (
          <aside class="install" data-testid="install-hint">
            <div>
              <strong>Als App installieren</strong>
              {install ? (
                <button class="btn small" data-testid="install" onClick={install}>App installieren</button>
              ) : (
                <p>Tippe auf „Teilen“ und dann auf „Zum Home-Bildschirm“.</p>
              )}
            </div>
            <button class="iconbtn" aria-label="Hinweis schließen" onClick={() => { flag.set('installHint'); setHint(false); }}><Icon name="close" size={20} /></button>
          </aside>
        )}
        {failed && <p class="error" role="alert">Deine Collagen ließen sich nicht laden. Schließe die App und öffne sie erneut.</p>}
        {list && !list.length && (
          <div class="emptyhome">
            <img src={`${import.meta.env.BASE_URL}icons/icon-512.png`} alt="" width="132" height="132" />
            <h2>Noch keine Collage</h2>
            <p>Wähle 2 bis 30 Fotos aus. Sie bleiben auf deinem Gerät.</p>
          </div>
        )}
        <ul class="grid">
          {list?.map(({ p, url }) => (
            <li key={p.id}>
              <button class="thumb" data-testid="project" aria-label={`${p.name} öffnen`} onClick={() => onOpen(p)}>
                {url && <img src={url} alt="" />}
              </button>
              <div class="caption">
                <span>{p.name}</span>
                <button class="iconbtn" aria-label={`Optionen für ${p.name}`} onClick={() => { setMenu(p); setView('menu'); setName(p.name); }}><Icon name="more" size={20} /></button>
              </div>
            </li>
          ))}
        </ul>
      </main>
      <footer class="bottom">
        <button class="btn wide" data-testid="new" onClick={onNew}><Icon name="plus" size={22} />Neue Collage</button>
      </footer>
      {menu && (
        <Sheet title={view === 'delete' ? 'Collage löschen?' : view === 'rename' ? 'Umbenennen' : menu.name} onClose={() => setMenu(null)}>
          {view === 'menu' && (
            <div class="menu">
              <button onClick={() => setView('rename')}><Icon name="edit" />Umbenennen</button>
              <button onClick={() => duplicate(menu)}><Icon name="copy" />Duplizieren</button>
              <button class="danger" onClick={() => setView('delete')}><Icon name="trash" />Löschen</button>
            </div>
          )}
          {view === 'rename' && (
            <form onSubmit={async (e) => { e.preventDefault(); await saveProject({ ...menu, name: name.trim() || menu.name }); await done(); }}>
              <input class="textfield" aria-label="Name" value={name} maxLength={60} onInput={(e) => setName(e.currentTarget.value)} />
              <button class="btn wide">Speichern</button>
            </form>
          )}
          {view === 'delete' && (
            <>
              <p>„{menu.name}“ wird von diesem Gerät entfernt. Das lässt sich nicht rückgängig machen. Deine Fotos in der Fotos-App bleiben erhalten.</p>
              <button class="btn wide destructive" data-testid="confirm-delete" onClick={async () => { await deleteProject(menu.id); await done(); }}>Löschen</button>
              <button class="btn wide plain" onClick={() => setMenu(null)}>Abbrechen</button>
            </>
          )}
        </Sheet>
      )}
    </div>
  );
}
