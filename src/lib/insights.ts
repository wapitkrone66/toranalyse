/**
 * Automatische Auffälligkeiten: kurze Sätze zu dem, was in den (gefilterten) Szenen heraussticht.
 * Bewusst vorsichtig: unter MIN_SCENES Szenen gibt es keine Sätze, einzelne Werte brauchen
 * mindestens MIN_COUNT Szenen.
 */
import type { Scene } from './sportscode';

export const MIN_SCENES = 5;
const MIN_COUNT = 3;

/** Eine Card als Auswertungs-Dimension. */
export interface Dim {
  card: string;
  /** Name im Satz, z. B. „Phase“. */
  label: string;
  /** Werte der Szene in dieser Card (leer = keine Kategorie). */
  values: (s: Scene) => string[];
  format?: (key: string) => string;
  /** Für Tore-vs.-Gegentore-Vergleich verwenden (z. B. nicht bei „Spiel“). */
  compare?: boolean;
  /** Fehlende Codierung als Lücke melden. */
  gaps?: boolean;
  /** Cards derselben Familie hängen voneinander ab (z. B. Phase und Unterphase) und werden nicht kombiniert. */
  family?: string;
}

export interface Insight { kind: 'dominanz' | 'kombination' | 'vergleich' | 'luecke' | 'veraenderung'; text: string; strength: number; picks: { card: string; key: string }[] }
/** Wörter für die Sätze: many = „Tore“ (… der Tore), dat = „Toren“ (… von 17 Toren). */
export interface Words { one: string; many: string; dat: string }

const pct = (x: number) => `${Math.round(x * 100)} %`;
const count = (scenes: Scene[], d: Dim) => {
  const m = new Map<string, number>();
  let without = 0;
  for (const s of scenes) {
    const vs = [...new Set(d.values(s))];
    if (!vs.length) without++;
    vs.forEach((v) => m.set(v, (m.get(v) ?? 0) + 1));
  }
  return { m, without };
};

export function insights(F: Scene[], dims: Dim[], w: Words, other?: { scenes: Scene[]; w: Words }, noneKey = ''): Insight[] {
  const n = F.length;
  if (n < MIN_SCENES) return [];
  const out: Insight[] = [];
  const fmt = (d: Dim, k: string) => (d.format ? d.format(k) : k);
  const counted = dims.map((d) => ({ d, ...count(F, d) }));

  for (const { d, m, without } of counted) {
    // 1) Dominanz: ein Wert macht einen großen Teil aus
    const top = [...m].sort((a, b) => b[1] - a[1])[0];
    if (top && m.size >= 2 && top[1] >= MIN_COUNT) {
      const share = top[1] / n;
      const even = 1 / m.size;
      if (share >= 0.35 && share - even >= 0.1) {
        out.push({
          kind: 'dominanz',
          text: `${d.label} „${fmt(d, top[0])}“: ${top[1]} von ${n} ${w.dat} (${pct(share)}).`,
          strength: share * 0.8,
          picks: [{ card: d.card, key: top[0] }],
        });
      }
    }
    // 4) Lücken: viel nicht codiert
    if (d.gaps !== false && without / n >= 0.3 && without >= MIN_COUNT) {
      out.push({
        kind: 'luecke',
        text: `Bei ${without} von ${n} ${w.dat} ist „${d.label}“ nicht codiert. Aussagen dazu sind unsicher.`,
        strength: 0.05 + 0.1 * (without / n),
        picks: [{ card: d.card, key: noneKey }],
      });
    }
  }

  // 2) Kombinationen aus zwei Cards, die zusammen auffällig oft vorkommen
  const combos: Insight[] = [];
  for (let i = 0; i < counted.length; i++) {
    for (let j = i + 1; j < counted.length; j++) {
      const A = counted[i], B = counted[j];
      if (A.d.card === B.d.card || (A.d.family && A.d.family === B.d.family)) continue;
      const pairs = new Map<string, number>();
      for (const s of F) for (const a of new Set(A.d.values(s))) for (const b of new Set(B.d.values(s))) {
        const k = `${a}\u0001${b}`; pairs.set(k, (pairs.get(k) ?? 0) + 1);
      }
      for (const [k, c] of pairs) {
        if (c < MIN_COUNT) continue;
        const [a, b] = k.split('\u0001');
        const ca = A.m.get(a) ?? 0, cb = B.m.get(b) ?? 0;
        if (ca === n || cb === n) continue; // ein Wert, der ohnehin überall vorkommt, sagt nichts
        const lift = (c / n) / ((ca / n) * (cb / n));
        if (lift < 1.25 || c / n < 0.2) continue;
        combos.push({
          kind: 'kombination',
          text: `Häufig zusammen: „${fmt(A.d, a)}“ (${A.d.label}) und „${fmt(B.d, b)}“ (${B.d.label}) bei ${c} von ${n} ${w.dat}.`,
          strength: (c / n) * Math.min(lift, 3) * 0.35,
          picks: [{ card: A.d.card, key: a }, { card: B.d.card, key: b }],
        });
      }
    }
  }
  out.push(...combos.sort((x, y) => y.strength - x.strength).slice(0, 2));

  // 3) Tore vs. Gegentore
  if (other && other.scenes.length >= MIN_SCENES) {
    const on = other.scenes.length;
    for (const { d, m } of counted) {
      if (!d.compare) continue;
      const om = count(other.scenes, d).m;
      for (const [k, c] of m) {
        const a = c / n, b = (om.get(k) ?? 0) / on;
        if (Math.abs(a - b) < 0.25 || Math.max(c, om.get(k) ?? 0) < MIN_COUNT) continue;
        out.push({
          kind: 'vergleich',
          text: `${d.label} „${fmt(d, k)}“: ${pct(a)} der ${w.many}, ${a > b ? 'aber nur' : 'dagegen'} ${pct(b)} der ${other.w.many}.`,
          strength: Math.abs(a - b),
          picks: [{ card: d.card, key: k }],
        });
      }
    }
  }

  // Stärkste zuerst; höchstens ein Satz je Art und Card-Familie, höchstens eine Lücke
  const fam = new Map(dims.map((d) => [d.card, d.family ?? d.card]));
  const seen = new Set<string>();
  let gaps = 0;
  return out.sort((a, b) => b.strength - a.strength).filter((x) => {
    const sig = `${x.kind}:${x.picks.map((p) => fam.get(p.card) ?? p.card).sort().join('+')}`;
    if (seen.has(sig)) return false;
    if (x.kind === 'luecke' && gaps++ >= 1) return false;
    seen.add(sig); return true;
  }).slice(0, 5);
}

/**
 * Vergleich zweier Pakete: größte Veränderungen der Anteile (in Prozentpunkten).
 * Beide Pakete brauchen mindestens MIN_SCENES Szenen, Unterschiede unter 15 Punkten zählen nicht.
 */
export function changeInsights(A: Scene[], B: Scene[], dims: Dim[], w: Words, nameB: string): Insight[] {
  if (A.length < MIN_SCENES || B.length < MIN_SCENES) return [];
  const out: Insight[] = [];
  for (const d of dims) {
    if (d.compare === false) continue;
    const ma = count(A, d).m, mb = count(B, d).m;
    for (const k of new Set([...ma.keys(), ...mb.keys()])) {
      const ca = ma.get(k) ?? 0, cb = mb.get(k) ?? 0;
      const pa = ca / A.length, pb = cb / B.length;
      const diff = Math.round(pa * 100) - Math.round(pb * 100);
      if (Math.abs(diff) < 15 || Math.max(ca, cb) < MIN_COUNT) continue;
      out.push({
        kind: 'veraenderung',
        text: `${d.label} „${d.format ? d.format(k) : k}“: ${pct(pa)} der ${w.many}, in ${nameB} ${pct(pb)} (${diff > 0 ? '+' : '−'}${Math.abs(diff)} Prozentpunkte).`,
        strength: Math.abs(diff) / 100 + 0.05,
        picks: [{ card: d.card, key: k }],
      });
    }
  }
  const seen = new Set<string>();
  return out.sort((a, b) => b.strength - a.strength).filter((x) => {
    const sig = x.picks[0].card; if (seen.has(sig)) return false; seen.add(sig); return true;
  }).slice(0, 3);
}
