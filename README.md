# Toranalyse

Website zum Visualisieren und Auswerten der Tor- und Gegentoranalyse aus Hudl SportsCode.
Die Daten werden komplett im Browser gelesen. Nichts wird hochgeladen.

## Stand: Spielerprofile

Nach dem Laden eines `.SCDatabase`-Pakets:

- **Spielerliste:** alle Torschützen und Assistgeber mit Toren, Assists und Scorerpunkten, sortierbar.
- **Spielerprofil** per Klick: Fuß oder Kopf, Technik im Detail, Abschlusszone, Kontakte, Gegnerdruck,
  Entstehung, wer vorbereitet hat; bei Assists Assistart, Key-Assist, Assistzone und für wen; alle Szenen.

Spielernamen sind nirgends fest eingetragen. Sie werden aus den Labelgruppen `TORSCHÜTZE` und `ASSIST`
des jeweiligen Label-Windows gelesen (Format `Nummer_Name`, z. B. `10_Name`), damit jede Mannschaft
ihr eigenes Paket laden kann. Es zählen nur eigene Tore (`TOR/GEGENTOR: TOR`).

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
  lib/players.ts       Spieler, Tore, Assists und Details aus den Labels
  components/          Ansichten (Spielerliste, Spielerprofil, Balken, Spielfeld)
```
