import { useRef, useState } from 'preact/hooks';
import { useBack } from './back.ts';

const base = import.meta.env.BASE_URL;

/** Schlichte Zeichnungen in den Farben der App. */
function Art({ n }: { n: number }) {
  if (n === 0) return <img class="art" src={`${base}icons/icon-512.png`} alt="" />;
  return (
    <svg class="art" viewBox="0 0 200 200" aria-hidden="true">
      {n === 1 && (
        <>
          <g class="a-fill"><rect x="20" y="24" width="76" height="152" rx="8" /><rect x="104" y="24" width="76" height="68" rx="8" /></g>
          <g class="a-soft"><rect x="104" y="100" width="76" height="76" rx="8" /></g>
          <path class="a-line" d="M124 138h10c8 0 12 14 26 14M124 152h10c8 0 12-14 26-14M154 132l6 6-6 6M154 146l6 6-6 6" />
        </>
      )}
      {n === 2 && (
        <>
          <g class="a-soft"><rect x="14" y="62" width="50" height="50" rx="6" /><rect x="136" y="42" width="50" height="89" rx="6" /></g>
          <g class="a-fill"><rect x="72" y="50" width="56" height="72" rx="6" /></g>
          <g class="a-line"><path d="M20 152h160" /><circle cx="100" cy="152" r="9" class="a-knob" /></g>
        </>
      )}
      {n === 3 && (
        <>
          <g class="a-soft"><rect x="44" y="20" width="112" height="112" rx="10" /></g>
          <g class="a-fill"><rect x="54" y="30" width="44" height="92" rx="4" /><rect x="104" y="30" width="42" height="44" rx="4" /><rect x="104" y="80" width="42" height="42" rx="4" /></g>
          <path class="a-line" d="M100 146v34M86 167l14 14 14-14" />
        </>
      )}
    </svg>
  );
}

const PAGES = [
  ['Fotos wählen', 'Such dir 2 bis 30 Fotos aus. Sie verlassen dein Gerät nie.'],
  ['Zufall oder selbst bauen', 'Lass dir eine Anordnung mischen oder starte mit einer Vorlage. Ändern kannst du alles.'],
  ['Format wählen', 'Quadrat, Story, Hintergrund oder A4. Die Anordnung passt sich an.'],
  ['Sichern', 'Speichere die fertige Collage in voller Auflösung in deinen Fotos.'],
];

export function Tutorial({ onDone }: { onDone(): void }) {
  const [page, setPage] = useState(0);
  useBack(true, onDone);
  const track = useRef<HTMLDivElement>(null);
  // Während des Gleitens zählt das Ziel, damit schnelles Tippen weiterblättert
  const target = useRef<number | null>(null);
  const go = (n: number) => {
    target.current = n;
    setPage(n);
    track.current!.scrollTo({ left: n * track.current!.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const scrolled = (el: HTMLDivElement) => {
    const n = Math.round(el.scrollLeft / el.clientWidth);
    if (target.current !== null && n !== target.current) return;
    target.current = null;
    setPage(n);
  };
  return (
    <div class="tutorial" role="dialog" aria-modal="true" aria-label="Einführung">
      <header class="bar"><span /><button class="textbtn" data-testid="skip" onClick={onDone}>Überspringen</button></header>
      <div class="pages" ref={track} onPointerDown={() => (target.current = null)} onScroll={(e) => scrolled(e.currentTarget)}>
        {PAGES.map(([title, text], i) => (
          <section aria-hidden={i !== page}>
            <Art n={i} />
            <h2>{title}</h2>
            <p>{text}</p>
          </section>
        ))}
      </div>
      <div class="dots" aria-label={`Seite ${page + 1} von ${PAGES.length}`}>{PAGES.map((_, i) => <i class={i === page ? 'on' : ''} />)}</div>
      <footer class="bottom">
        <button class="btn wide" data-testid="tutorial-next" onClick={() => (page < PAGES.length - 1 ? go(page + 1) : onDone())}>{page < PAGES.length - 1 ? 'Weiter' : 'Los geht’s'}</button>
      </footer>
    </div>
  );
}
