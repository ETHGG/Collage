# Abschlussbericht Collage

Live: https://ethgg.github.io/Collage/

## Gebaut
- PWA (Vite, TypeScript, Preact, Canvas, IndexedDB), komplett lokal, offline, mit Update-Hinweis.
- Zufallscollagen in fünf Stilen mit Orientierungslogik, Anpinnen und Neu mischen; Vorlagen für 2–30 Fotos.
- Editor: Tauschen, Ersetzen, Entfernen, Trennlinien, Zwei-Finger-Zoom, Drehen, Spiegeln; Formate mit Live-Vorschau; Rahmen, Hintergründe, Filter, Text; Rückgängig; Projekte.
- Export JPG/PNG unter 16 Megapixel: Sichern, Teilen, am Computer Herunterladen.
- Einführung, Hinweisblasen, Installationshinweis, Startbilder, in Blender gerendertes Symbol.

## Wichtige Entscheidungen
Siehe [DECISIONS.md](DECISIONS.md). Kern: ein Schnittbaum für alle Layouts; Bäume werden auf das Format gestreckt, dadurch verteilt sich der Beschnitt gleichmäßig.

## Prüfung
- 14 Layout-Tests (Orientierung, Beschnitt ≤ 25 % bei 4–30 Fotos in allen Formaten, lückenlos, ohne Überlappung, Vielfalt, Pins).
- Nachtrag: Android- und Tablet-Anpassungen; die Ablauftests laufen als „iPhone 13“, „Pixel 7“ und „iPad“.
- 17 Ablauftests in Playwright-WebKit (iPhone 13), lokal, in der CI und gegen die Live-Adresse.
- Einzelne Ablauftests hingen gelegentlich. Ursache (in der CI gefunden): „Neue Version verfügbar“ erschien fälschlich beim ersten Start und verdeckte Knöpfe. Behoben und per Test abgesichert.
- Der Update-Hinweis selbst (zweite Version ersetzt die erste) ist nicht automatisch getestet.
- Code-Abnahme durch einen zweiten Durchgang; die acht Befunde sind behoben, bis auf zwei bewusst belassene Punkte (siehe Grenzen).

## Bekannte Grenzen
- Android und iPad sind nur nachgestellt geprüft (Chromium „Pixel 7“, WebKit „iPad“), noch auf keinem echten Gerät.
- Direktes Speichern in die Fotos-App ist aus einer Web-App nicht möglich; der Weg führt über langes Drücken auf das Bild.
- **Nicht auf einem echten iPhone geprüft.** Playwright-WebKit hat weder das iOS-Teilen-Menü noch die iOS-Speichergrenzen, Fotoauswahl oder HEIC.
- HEIC öffnet nur, wo der Browser es kann (Safari ja, Chrome nein). iOS wandelt bei der Auswahl meist selbst in JPEG um.
- Bei 2–3 Fotos in extremen Formaten (z. B. zwei Querformate in 9:16) ist mehr als 25 % Beschnitt nicht vermeidbar.
- Mit angepinnten Fotos bestimmt der gewählte Stil die freien Bereiche nicht (kein Stil wird dann als aktiv gezeigt).
- Trennlinien lassen sich auch im Zufallsmodus ohne sichtbare Griffe ziehen; danach gilt die Collage als bearbeitet und wird beim Formatwechsel angepasst statt neu gemischt.
- Gesichtserkennung nur, wo es `FaceDetector` gibt (Safari nicht); sonst Kanten-Schwerpunkt.
- Projekte liegen nur auf dem Gerät. Safari kann Webdaten nach längerer Nichtnutzung löschen; installiert ist das unwahrscheinlicher.
- Safari und Homescreen-App haben getrennte Speicher.
- Emojis oder seltene Schriftzeichen im Text nutzen die Systemschrift.

## Ideen für Version 2
- Sicherung/Übertragung von Projekten als Datei.
- Gesichtserkennung mit kleinem lokalem Modell.
- Text drehen und skalieren mit zwei Fingern, Schatten.
- Freie Anordnung mit überlappenden Fotos, Sticker-freie Rahmenstile.
- Englische Oberfläche.
