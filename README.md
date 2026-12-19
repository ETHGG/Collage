# Collage

## → [App öffnen: https://ethgg.github.io/Collage/](https://ethgg.github.io/Collage/)

<img src="public/icons/icon-192.png" width="96" alt="App-Symbol">

Schöne Fotocollagen fürs iPhone. Läuft komplett im Browser: Fotos verlassen das Gerät nie, es gibt kein Backend und kein Tracking.

## Was die App kann

- **Zufallscollage** aus 2–30 Fotos in fünf Stilen (Raster, Gemischt, Hauptbild, Zeilen, Spalten). Hochformat-Fotos bekommen hochformatige Zellen, Querformat-Fotos querformatige. „Neu mischen“, einzelne Fotos anpinnen.
- **Selbst bauen** mit Vorlagen, Fotos tauschen, ersetzen, entfernen, Trennlinien ziehen, mit zwei Fingern zoomen und verschieben, drehen, spiegeln.
- **Formate** mit Live-Vorschau: 1:1, 4:5, 9:16, iPhone-Hintergrund, 3:4, 4:3, 2:3, 3:2, 16:9, A4 hoch und quer, eigenes Format.
- **Gestalten:** Abstand, Rand, Ecken, Farben, weichgezeichnetes Foto, Strukturen, 11 Filter, Helligkeit/Kontrast/Sättigung, Text in vier Schriften.
- Rückgängig/Wiederholen, automatisches Speichern, Projektübersicht.
- **Export** als JPG oder PNG. Auf dem iPhone: „In Fotos sichern“ (Bild gedrückt halten) oder „Teilen“.
- Offline nutzbar, meldet neue Versionen.

## Auf dem iPhone installieren

1. [Link](https://ethgg.github.io/Collage/) in **Safari** öffnen.
2. Auf **Teilen** tippen.
3. **„Zum Home-Bildschirm“** wählen und hinzufügen.

Die installierte App hat einen eigenen Speicher, getrennt von Safari.

## Android, iPad und Computer

Die App erkennt das Gerät und passt sich an:

- **Android:** Knopf „App installieren“, „In Fotos sichern“ speichert mit einem Tipp (Downloads und Galerie), bei wenig Arbeitsspeicher kleinere Vorschaubilder und Exporte.
- **Tablets:** eigene Ansicht mit allen Formaten und Vorlagen auf einen Blick, im Querformat mit Seitenleiste.
- **Zurück-Taste:** schließt erst Fenster und Werkzeuge, dann geht es zur Übersicht.

## Bildschirmfotos

| Start | Editor | Format | Sichern |
|---|---|---|---|
| ![Start](docs/screenshots/16-start-light.png) | ![Editor](docs/screenshots/06-editor-light.png) | ![Format](docs/screenshots/08-format-light.png) | ![Sichern](docs/screenshots/14-fertig-light.png) |
| ![Start dunkel](docs/screenshots/16-start-dark.png) | ![Editor dunkel](docs/screenshots/06-editor-dark.png) | ![Filter](docs/screenshots/10-filter-dark.png) | ![Text](docs/screenshots/11-text-dark.png) |

| Tablet hoch | Tablet quer |
|---|---|
| ![Tablet hoch](docs/screenshots/18-tablet-hoch.png) | ![Tablet quer](docs/screenshots/19-tablet-quer.png) |

Alle Bildschirme (hell und dunkel) liegen unter [docs/screenshots](docs/screenshots).

## App-Symbol

<img src="design/icon/icon-1024.png" width="240" alt="App-Symbol: drei Foto-Abzüge auf Tannengrün">

In Blender gerendert: `design/icon/build_icon.py` (Skript), `icon.blend`, Original-Renderings.

## Entwickeln

```sh
npm ci
npm run dev                      # Entwicklung
npm test                         # Layout-Tests (Vitest)
npm run build && npm run e2e     # Ablauftests: iPhone 13, Pixel 7, iPad
SHOTS=1 npx playwright test screenshots
node scripts/splash.mjs          # Startbilder neu erzeugen
```

Jeder Push auf `main` testet, baut und veröffentlicht über GitHub Actions.

## Projektstruktur

```
src/model     Datenmodell (Projekt, Schnittbaum, Formate)
src/layout    Layout-Algorithmus und Vorlagen (rein, getestet)
src/render    Zeichnen, Filter, Export
src/media     Fotos einlesen, Vorschaubilder
src/store     IndexedDB
src/ui        Oberfläche
src/pwa       Service Worker und Update-Hinweis
tests, e2e    Unit- und Ablauftests
design/icon   App-Symbol
```

Entscheidungen: [DECISIONS.md](DECISIONS.md) · Abschlussbericht: [REPORT.md](REPORT.md)
