# Toranalyse

Website zum Visualisieren und Auswerten der Tor- und Gegentoranalyse aus Hudl SportsCode.
Die Daten werden komplett im Browser gelesen. Nichts wird hochgeladen.

## Stand: Schritt 1 – Rohdaten

Ein `.SCDatabase`-Paket laden und alle Daten daraus unverändert anzeigen:

- Übersicht (Szenen, Zeilen, Timelines, Labelgruppen, Videoordner, Tabellen)
- Szenen mit allen Feldern und einer Spalte pro Labelgruppe
- Labelgruppen mit Nutzungszahlen
- Video-Infos (`video.json`, `stream.json`, vorhandene Dateien)
- jede Tabelle der Realm-Datenbank im Rohformat

Laden geht per Drag-and-drop des Pakets, über die Ordnerauswahl, direkt mit `Database/Realm.realm` oder mit einer ZIP-Datei des Pakets.

## Technik

- React 18 + TypeScript, gebaut mit Vite
- eigener, rein lesender Realm-Leser in `src/lib/realm.ts` (keine native Abhängigkeit)
- `npm run build` erzeugt eine einzige Datei `dist/index.html`, die man weitergeben und direkt öffnen kann

## Auf dem Mac starten (einmalig einrichten)

1. **Node.js** installieren: https://nodejs.org → „LTS“ herunterladen und installieren.
2. **GitHub Desktop** installieren: https://desktop.github.com → mit dem GitHub-Konto anmelden.
3. In GitHub Desktop: *File → Clone Repository* → `toranalyse` wählen → *Clone*.
4. In GitHub Desktop: *Repository → Open in Terminal*, dann einmalig:
   ```bash
   npm install
   ```
5. Starten:
   ```bash
   npm run dev
   ```
   und die angezeigte Adresse (http://localhost:5173) in Chrome oder Safari öffnen.

**Neuer Schritt von Claude:** Pull Request auf GitHub ansehen und mergen → in GitHub Desktop *Fetch origin* / *Pull origin* → im Terminal `npm install` (falls neue Pakete) und `npm run dev`.

## Entwickeln

```bash
npm install
npm run dev      # lokaler Entwicklungsserver
npm test         # Tests
npm run build    # dist/index.html
```

Echte Datenbanken gehören nicht ins Repository (Spielerdaten). Für die Tests mit einer echten Datenbank:

```bash
TORANALYSE_REALM="/Pfad/zu/Tore und Gegentore.SCDatabase/Database/Realm.realm" npm test
```

## Aufbau

```
src/
  lib/realm.ts         Realm-Datei lesen (Tabellen, Spalten, Zeilen)
  lib/sportscode.ts    SportsCode-Szenen mit aufgelösten Labels
  lib/load.ts          Paket aus Drag-and-drop, Ordnerauswahl, Datei oder ZIP
  lib/zip.ts           kleiner ZIP-Leser
  components/          Ansichten (Übersicht, Szenen, Labelgruppen, Videos, Rohe Tabellen)
```
