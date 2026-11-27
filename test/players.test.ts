import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildPlayers, parsePlayer, pretty, techniqueDetail } from '../src/lib/players';
import { readRealm } from '../src/lib/realm';
import { extractSportsCode, type Scene } from '../src/lib/sportscode';

let k = 0;
const scene = (row: string, labels: Record<string, string[]>): Scene => ({
  key: k++, id: `id-${k}`, row, timeline: 'BVB - XYZ', number: 1, start: 0, end: 24, notes: '', path: '', originalGroup: row, labels,
});

describe('Spieler werden dynamisch aus den Labels gelesen', () => {
  // frei erfundene Namen: die App kennt keine festen Spielernamen
  const scenes = [
    scene('Tor', { 'TOR/GEGENTOR': ['TOR'], 'TORSCHÜTZE': ['7_Muster'], ASSIST: ['11_Beispiel'], ABSCHLUSSTECHNIK: ['KOPFBALL'] }),
    scene('Tor', { 'TOR/GEGENTOR': ['TOR'], 'TORSCHÜTZE': ['7_Muster'], ABSCHLUSSTECHNIK: ['LINKER FUß'], 'LINKER FUß': ['SPANN'] }),
    scene('Tor', { 'TOR/GEGENTOR': ['TOR'], 'TORSCHÜTZE': ['11_Beispiel'], ASSIST: ['7_Muster'] }),
    scene('Tor', { 'TOR/GEGENTOR': ['TOR'], 'TORSCHÜTZE': ['EIGENTOR'] }),
    scene('Tor', { 'TOR/GEGENTOR': ['TOR'] }),
    // Gegentore zählen nie für eigene Spieler, auch wenn versehentlich ein Name gesetzt ist
    scene('Gegentor', { 'TOR/GEGENTOR': ['GEGENTOR'], 'TORSCHÜTZE': ['7_Muster'] }),
  ];
  const s = buildPlayers(scenes);

  it('zählt Tore und Assists pro Spieler', () => {
    const m = s.players.find((p) => p.label === '7_Muster')!;
    const b = s.players.find((p) => p.label === '11_Beispiel')!;
    expect([m.goals.length, m.assists.length]).toEqual([2, 1]);
    expect([b.goals.length, b.assists.length]).toEqual([1, 1]);
    expect(s.players[0].label).toBe('7_Muster');
  });

  it('trennt Eigentore und Tore ohne Torschützen', () => {
    expect(s.ownGoals).toHaveLength(5);
    expect(s.ownGoalLabels).toHaveLength(1);
    expect(s.goalsWithoutScorer).toHaveLength(1);
    expect(s.players.some((p) => p.label === 'EIGENTOR')).toBe(false);
  });

  it('liest Nummer und Namen', () => {
    expect(parsePlayer('10_Name Zwei')).toMatchObject({ number: '10', name: 'Name Zwei' });
    expect(parsePlayer('0_U15')).toMatchObject({ number: null, name: 'U15 (Gastspieler)' });
    expect(parsePlayer('Ohne Nummer')).toMatchObject({ number: null, name: 'Ohne Nummer' });
  });

  it('fasst die Technik im Detail mit dem Fuß zusammen', () => {
    expect([...techniqueDetail(s.players[0].goals).keys()]).toEqual(['Linker Fuß · Spann']);
    expect(pretty('LINKER FUß')).toBe('Linker Fuß');
    expect(pretty('4+')).toBe('4+');
  });
});

const path = process.env.TORANALYSE_REALM;
(path && existsSync(path) ? describe : describe.skip)('Spieler aus echter Datenbank', () => {
  it('jedes eigene Tor mit Torschützen ist genau einem Spieler zugeordnet', () => {
    const buf = readFileSync(path!);
    const sc = extractSportsCode(readRealm(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)));
    const st = buildPlayers(sc.scenes);
    const goals = st.players.reduce((n, p) => n + p.goals.length, 0);
    expect(goals + st.goalsWithoutScorer.length + st.ownGoalLabels.length).toBe(st.ownGoals.length);
    expect(st.players.length).toBeGreaterThan(0);
  });
});
