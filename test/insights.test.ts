import { describe, expect, it } from 'vitest';
import { insights, type Dim } from '../src/lib/insights';
import type { Scene } from '../src/lib/sportscode';

const sc = (k: number, labels: Record<string, string[]>) => ({ key: k, id: String(k), labels } as unknown as Scene);
const dim: Dim = { card: 'Fuß', label: 'Abschluss mit', values: (s) => s.labels.FUSS ?? [] };
const w = { one: 'Tor', many: 'Tore', dat: 'Toren' };

describe('insights', () => {
  it('gibt unter 5 Szenen keine Sätze aus', () => {
    expect(insights([sc(1, { FUSS: ['L'] }), sc(2, { FUSS: ['L'] })], [dim], w)).toEqual([]);
  });
  it('findet einen dominanten Wert und setzt den passenden Filter', () => {
    const S = [1, 2, 3, 4].map((k) => sc(k, { FUSS: ['L'] })).concat([sc(5, { FUSS: ['R'] }), sc(6, { FUSS: ['K'] })]);
    const [top] = insights(S, [dim], w);
    expect(top.text).toBe('Abschluss mit „L“: 4 von 6 Toren (67 %).');
    expect(top.picks).toEqual([{ card: 'Fuß', key: 'L' }]);
  });
});
