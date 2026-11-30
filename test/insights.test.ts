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

import { changeInsights } from '../src/lib/insights';
describe('changeInsights', () => {
  const mk = (n: number, l: number, off = 0) => Array.from({ length: n }, (_, i) => sc(i + off, { FUSS: [i < l ? 'L' : 'R'] }));
  it('meldet große Änderungen in Prozentpunkten, auch bei unterschiedlicher Anzahl', () => {
    const [x] = changeInsights(mk(10, 8), mk(20, 6, 100), [dim], w, 'Vorsaison');
    expect(x.text).toBe('Abschluss mit „L“: 80 % der Tore, in Vorsaison 30 % (+50 Prozentpunkte).');
  });
  it('schweigt bei kleinen Unterschieden oder zu wenigen Szenen', () => {
    expect(changeInsights(mk(10, 5), mk(20, 9, 100), [dim], w, 'B')).toEqual([]);
    expect(changeInsights(mk(4, 4), mk(20, 0, 100), [dim], w, 'B')).toEqual([]);
  });
});
