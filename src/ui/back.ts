import { useEffect, useRef } from 'preact/hooks';

/**
 * Zurück-Taste und Zurück-Geste schließen die oberste Ebene statt die App zu verlassen.
 * Je offener Ebene liegt ein Eintrag im Verlauf; abgeglichen wird gesammelt, weil history.go asynchron ist.
 */
const stack: { close(): void }[] = [];
let depth = 0;
let going = false;
let timer = 0;

function sync() {
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    if (going) return;
    if (stack.length < depth) {
      going = true;
      history.go(stack.length - depth);
    } else while (depth < stack.length) history.pushState({ depth: ++depth }, '');
  });
}

addEventListener('popstate', (e) => {
  depth = (e.state as { depth?: number } | null)?.depth ?? 0;
  if (going) going = false;
  else while (stack.length > depth) stack.pop()!.close();
  sync();
});

export function useBack(active: boolean, onBack: () => void) {
  const handler = useRef(onBack);
  handler.current = onBack;
  useEffect(() => {
    if (!active) return;
    const entry = { close: () => handler.current() };
    stack.push(entry);
    sync();
    return () => {
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
      sync();
    };
  }, [active]);
}
