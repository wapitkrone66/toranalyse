import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readRealm } from '../src/lib/realm';
import { extractSportsCode } from '../src/lib/sportscode';

// Echte Spielerdaten gehören nicht ins Repository. Pfad zu einer Realm.realm per
// Umgebungsvariable setzen, z. B.:
//   TORANALYSE_REALM="…/Tore und Gegentore.SCDatabase/Database/Realm.realm" npm test
const path = process.env.TORANALYSE_REALM;
const run = path && existsSync(path) ? describe : describe.skip;

run('Realm-Leser mit echter SportsCode-Datenbank', () => {
  const load = () => {
    const buf = readFileSync(path!);
    return readRealm(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  };

  it('liest alle Tabellen ohne Fehler', () => {
    const rf = load();
    expect(rf.tables.map((t) => t.name)).toContain('class_RealmInstance');
    for (const t of rf.tables) expect(t.error).toBeUndefined();
  });

  it('löst Szenen mit Labels auf', () => {
    const sc = extractSportsCode(load());
    expect(sc.scenes.length).toBeGreaterThan(0);
    const withLabels = sc.scenes.filter((s) => Object.keys(s.labels).length > 0);
    expect(withLabels.length).toBeGreaterThan(0);
    for (const s of sc.scenes) {
      expect(s.id).toMatch(/^[0-9A-F-]{36}$/);
      expect(s.end! >= s.start!).toBe(true);
    }
  });
});

describe('Realm-Leser Grundprüfung', () => {
  it('lehnt Dateien ab, die keine Realm-Datenbank sind', () => {
    expect(() => readRealm(new ArrayBuffer(64))).toThrow(/keine Realm-Datenbank/);
  });
});
