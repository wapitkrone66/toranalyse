import { describe, expect, it } from 'vitest';
import { minuteBucket, phaseOf } from '../src/lib/stats';
import type { Scene } from '../src/lib/sportscode';

const scene = (labels: Record<string, string[]>) => ({ key: 1, id: 'x', row: 'Tor', timeline: 'A', number: 1, start: 0, end: 1, notes: '', path: '', originalGroup: '', labels } as unknown as Scene);

describe('stats', () => {
  it('fasst Spielminuten in 15-Minuten-Abschnitte', () => {
    expect(minuteBucket('0-5')).toBe('0–15');
    expect(minuteBucket('40-45')).toBe('30–45+');
    expect(minuteBucket('45+')).toBe('30–45+');
    expect(minuteBucket('50-55')).toBe('45–60');
    expect(minuteBucket('90+')).toBe('75–90+');
  });
  it('erkennt die Spielphase über die Gruppennamen', () => {
    expect(phaseOf(scene({ UMSCHALTEN: ['GEGENPRESSING'] }))).toBe('Umschaltspiel');
    expect(phaseOf(scene({ BALLBESITZ: ['SPIELAUFBAU'] }))).toBe('Ballbesitz');
    expect(phaseOf(scene({ STANDARD: ['ECKE'] }))).toBe('Standard');
    expect(phaseOf(scene({ FREISTOß: ['DIREKT'] }))).toBe('Standard');
    expect(phaseOf(scene({ ASSIST: ['7_X'] }))).toBe(null);
  });
});
