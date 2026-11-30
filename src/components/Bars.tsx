import { pretty } from '../lib/players';

/** Schlüssel für Szenen ohne Label in dieser Gruppe. */
export const NONE = '\u0000ohne';
export const NONE_TEXT = 'Keine Kategorie zugewiesen';

/** Macht Balken anklickbar: ein Klick wählt das Label aus, ein zweiter hebt die Auswahl auf. */
export interface Pick { selected: string | null; onPick: (key: string) => void }

/** Zahlen des Vergleichspakets für dieselbe Card. */
export interface CmpCounts { counts: Map<string, number>; total: number; without: number }

interface Props {
  title: string; counts: Map<string, number>; total: number; without?: number; order?: 'count' | 'natural' | 'given';
  format?: (l: string) => string; hint?: string; pick?: Pick;
  /** Vergleich: dann werden Anteile (Prozent vom jeweiligen Gesamtwert) nebeneinander gezeigt. */
  cmp?: CmpCounts;
}

const pct = (n: number, t: number) => (t ? (100 * n) / t : 0);

/** Horizontale Balken: ein Balken pro Label, Länge im Verhältnis zur Anzahl Szenen. */
export default function Bars({ title, counts, total, without = 0, order = 'count', format = pretty, hint, pick, cmp }: Props) {
  const keys = [...new Set([...counts.keys(), ...(cmp ? cmp.counts.keys() : [])])];
  const val = (k: string) => counts.get(k) ?? 0;
  const sorted = order === 'given' ? keys : keys.sort(order === 'natural'
    ? (a, b) => a.localeCompare(b, 'de', { numeric: true })
    : (a, b) => val(b) - val(a) || (cmp ? (cmp.counts.get(b) ?? 0) - (cmp.counts.get(a) ?? 0) : 0) || a.localeCompare(b, 'de', { numeric: true }));
  // Szenen ohne Label kommen als eigene, letzte Zeile dazu – aber nur, wenn es welche gibt.
  if (without > 0 || (cmp && cmp.without > 0)) sorted.push(NONE);
  const a = (k: string) => (k === NONE ? without : val(k));
  const b = (k: string) => (!cmp ? 0 : k === NONE ? cmp.without : cmp.counts.get(k) ?? 0);
  const max = cmp
    ? Math.max(1e-9, ...sorted.map((k) => Math.max(pct(a(k), total), pct(b(k), cmp.total))))
    : Math.max(1, ...sorted.map(a));
  return (
    <div className="card">
      <h3>{title}</h3>
      {hint && <p className="hint">{hint}</p>}
      {sorted.length ? (
        <ul className={`bars${pick ? ' pickable' : ''}${cmp ? ' cmp' : ''}`}>
          {sorted.map((label) => {
            const n = a(label);
            const label2 = label === NONE ? NONE_TEXT : format(label);
            let inner;
            if (cmp) {
              const pa = pct(n, total), pb = pct(b(label), cmp.total), d = Math.round(pa) - Math.round(pb);
              inner = (
                <>
                  <span className="bl">{label2}</span>
                  <span className="bt2">
                    <span className="bt"><span className="bf" style={{ width: `${(100 * pa) / max}%` }} /></span>
                    <span className="bt"><span className="bf b" style={{ width: `${(100 * pb) / max}%` }} /></span>
                  </span>
                  <span className="bv2">
                    <span><b>{Math.round(pa)} %</b><small> ({n})</small></span>
                    <span className="vbb">{Math.round(pb)} %<small> ({b(label)})</small></span>
                  </span>
                  <span className={`bd${d > 0 ? ' up' : d < 0 ? ' down' : ''}`} title="Veränderung in Prozentpunkten">{d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '±0'}</span>
                </>
              );
            } else {
              inner = (
                <>
                  <span className="bl">{label2}</span>
                  <span className="bt"><span className="bf" style={{ width: `${(100 * n) / max}%` }} /></span>
                  <span className="bv">{n}<small>{total ? ` · ${Math.round(pct(n, total))} %` : ''}</small></span>
                </>
              );
            }
            return (
              <li key={label} className={label === NONE ? 'none' : undefined}>
                {pick ? (
                  <button type="button" className={`brow${pick.selected === label ? ' sel' : ''}`} aria-pressed={pick.selected === label}
                    title="Szenen dazu anzeigen" onClick={() => pick.onPick(label)}>{inner}</button>
                ) : <div className="brow">{inner}</div>}
              </li>
            );
          })}
        </ul>
      ) : <p className="empty">Keine Einträge.</p>}
    </div>
  );
}
