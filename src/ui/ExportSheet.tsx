import { useEffect, useRef, useState } from 'preact/hooks';
import type { Project } from '../model/types.ts';
import { exportSize, renderExport, type SizeKey } from '../render/export.ts';
import { Segmented, Sheet, Slider } from './common.tsx';
import { isAndroid, isIos } from '../platform.ts';
import { useBack } from './back.ts';
import { Icon } from './icons.tsx';

export function ExportSheet({ project, onClose }: { project: Project; onClose(): void }) {
  const [type, setType] = useState<'image/jpeg' | 'image/png'>('image/jpeg');
  const [size, setSize] = useState<SizeKey>('large');
  const [quality, setQuality] = useState(92);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ file: File; url: string } | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const job = useRef(0);
  useBack(saving, () => setSaving(false));
  const dim = exportSize(project.format, size);

  const reset = () => {
    job.current++;
    setProgress(null);
    setSaving(false);
    setResult((r) => {
      if (r) URL.revokeObjectURL(r.url);
      return null;
    });
  };
  useEffect(() => () => reset(), []);

  // Erst rendern, dann teilen: iOS verlangt für navigator.share einen frischen Fingertipp
  const render = async () => {
    setError('');
    setProgress(0);
    const mine = ++job.current;
    try {
      const blob = await renderExport(project, dim.w, dim.h, type, quality / 100, (f) => mine === job.current && setProgress(f));
      if (mine !== job.current) return;
      const name = `${project.name.replace(/[^\p{L}\p{N} _.-]/gu, '').trim() || 'Collage'}.${type === 'image/png' ? 'png' : 'jpg'}`;
      const file = new File([blob], name, { type });
      setResult({ file, url: URL.createObjectURL(blob) });
    } catch (e) {
      console.warn(e);
      setError('Das Bild ließ sich nicht erzeugen. Wähle eine kleinere Größe und versuche es erneut.');
    }
    setProgress(null);
  };

  const canShare = !!result && !!navigator.canShare?.({ files: [result.file] });
  const share = () => {
    navigator.share({ files: [result!.file] }).catch((e) => {
      if (e.name !== 'AbortError') setError('Teilen hat nicht geklappt. Versuche es erneut.');
    });
  };

  return (
    <Sheet title="Sichern" onClose={onClose}>
      {result ? (
        <>
          <img class="result" data-testid="export-result" src={result.url} alt="Fertige Collage" />
          <p class="hint">{dim.w} × {dim.h} Pixel, {(result.file.size / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 1 })} MB</p>
          {isIos ? (
            // Web-Apps dürfen nicht selbst in die Fotos-App schreiben: das geht nur über langes Drücken auf das Bild
            <button class="btn wide" data-testid="save" onClick={() => setSaving(true)}><Icon name="download" size={20} />In Fotos sichern</button>
          ) : (
            <a class="btn wide" data-testid="download" href={result.url} download={result.file.name}><Icon name="download" size={20} />{isAndroid ? 'In Fotos sichern' : 'Herunterladen'}</a>
          )}
          {isAndroid && <p class="hint">Das Bild liegt danach unter „Downloads“ und in deiner Galerie.</p>}
          {canShare && <button class="btn wide secondary" data-testid="share" onClick={share}><Icon name="share" size={20} />Teilen</button>}
          <button class="btn wide plain" onClick={reset}>Andere Einstellungen</button>
        </>
      ) : (
        <>
          <Segmented label="Dateityp" value={type} onChange={setType} options={[['image/jpeg', 'JPG'], ['image/png', 'PNG']]} />
          <Segmented label="Größe" value={size} onChange={setSize} options={[['standard', 'Standard'], ['large', 'Groß'], ['max', 'Maximal']]} />
          <p class="hint">{dim.w} × {dim.h} Pixel</p>
          {type === 'image/jpeg' && <Slider label="Qualität" min={60} max={100} value={quality} onInput={setQuality} show={`${quality} %`} />}
          <button class="btn wide" data-testid="render" disabled={progress !== null} onClick={render}>
            {progress === null ? 'Bild erstellen' : `Wird erstellt … ${Math.round(progress * 100)} %`}
          </button>
        </>
      )}
      {error && <p class="error" role="alert">{error}</p>}
      {saving && result && (
        <div class="saveview" role="dialog" aria-label="In Fotos sichern">
          <p><b>Bild gedrückt halten</b>, dann „In Fotos sichern“ wählen.</p>
          <img data-testid="save-image" src={result.url} alt="Fertige Collage" />
          <button class="btn wide" onClick={() => setSaving(false)}>Fertig</button>
        </div>
      )}
    </Sheet>
  );
}
