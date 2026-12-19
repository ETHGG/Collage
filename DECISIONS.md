# Entscheidungen

- `~/Collage` existierte entgegen der Vorgabe nicht; Ordner und Repo (Branch `main`) neu angelegt.
- Kein Node/Homebrew vorhanden (Homebrew braucht sudo): Node 26 LTS von nodejs.org, Prüfsumme geprüft, nach `~/.local/node`.
- Blender 5.3 war schon installiert.
- Skill `pwa-development` ist nicht installiert; PWA nach bewährten Regeln selbst gebaut.
- Eigener kleiner Service Worker statt `vite-plugin-pwa`: weniger Abhängigkeiten, volle Kontrolle über Update-Hinweis.
- Preact (klein, bekannt) statt Svelte.
- Git-Autor mit noreply-Adresse, Anmeldung über `gh` nur für dieses Repo.
- Ein Schnittbaum-Modell für alle Layouts (Zufall, Vorlagen, Trennlinien, Pins). Nicht-Guillotine-Formen (Windrad) entfallen.
- Beschnitt: Bäume werden auf das Zielformat gestreckt, dadurch verteilt sich der Beschnitt gleichmäßig. Intern gilt 22 %, getestet werden höchstens 25 % (4–30 Fotos, alle Formate).
- Bei 2–3 Fotos in extremen Formaten ist die Grenze rechnerisch nicht immer erreichbar; dann gewinnt der Aufbau mit dem kleinsten Beschnitt.
- Gelingt ein gewählter Stil mit den Fotos nicht sauber, wird auf einen ähnlichen Aufbau ausgewichen (lieber passende Zellen als starker Beschnitt).
- App-Symbol: drei Abzüge (hoch, quer, quadratisch) auf Tannengrün, Akzentfarbe der App.
- Filter als eigene Farbmatrix (Safari kennt `ctx.filter` nicht); während des Schiebens auf verkleinerter Fassung.
- Export erst rendern, dann eigene Knöpfe (iOS verlangt für das Teilen-Menü einen frischen Fingertipp). Auf Wunsch getrennt: „In Fotos sichern“ zeigt das Bild zum Gedrückthalten (Web-Apps können nicht direkt in Fotos schreiben), „Teilen“ öffnet das Teilen-Menü. „Herunterladen“ gibt es nur außerhalb von iOS.
- Die Nutzungsseite von claude.ai war nicht lesbar (gesperrt); stattdessen nach jeder Phase committet und gepusht.
- Fotos und Vorschaubilder liegen als ArrayBuffer in IndexedDB (verlässlicher als Blobs in Safari).
