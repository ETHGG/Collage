# Collage – Projektregeln

- Web-App (PWA) für Fotocollagen. Ziel: iPhone 13 (390×844), Safari und Homescreen-App; Desktop muss sauber laufen.
- Alles lokal: kein Backend, kein Tracking, keine externen Requests zur Laufzeit.
- Oberfläche auf Deutsch. Eine Akzentfarbe, Hell/Dunkel nach System, Touch-Ziele ≥ 44 pt, Übergänge 150–250 ms.
- Stack: Vite, TypeScript, Preact, Canvas 2D, IndexedDB. `base: '/Collage/'`.
- `src/layout` und `src/model` sind rein (kein DOM) und per Vitest abgedeckt.
- Editor, Miniaturen und Export zeichnen über denselben Code (`src/render`). Kein `ctx.filter` (fehlt in Safari).
- Node liegt lokal unter `~/.local/node` (`export PATH=$HOME/.local/node/bin:$PATH`).
- Befehle: `npm test`, `npm run build`, `npm run preview`, `npm run e2e` (gegen Live: `BASE_URL=https://ethgg.github.io/Collage/ npm run e2e`).
- Nach jeder Phase committen, pushen, Workflow grün abwarten.
