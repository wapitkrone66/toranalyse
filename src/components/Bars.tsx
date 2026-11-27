import { pretty } from '../lib/players';

/** Schlüssel für „ohne Angabe“ beim Anklicken. */
export const NONE = '\u0000ohne';

/** Macht Balken anklickbar: ein Klick wählt das Label aus, ein zweiter hebt die Auswahl auf. */
export interface Pick { selected: string | null; onPick: (key: string) => void }

interface Props { title: string; counts: Map<string, number>; total: number; without?: number; order?: 'count' | 'natural' | 'given'; format?: (l: string) => string; hint?: string; pick?: Pick }

/** Horizontale Balken: ein Balken pro Label, Länge im Verhältnis zur Anzahl Szenen. */
export default function Bars({ title, counts, total, without = 0, order = 'count', format = pretty, hint, pick }: Props) {
  const rows = order === 'given' ? [...counts.entries()] : [...counts.entries()].sort(order === 'natural'
    ? (a, b) => a[0].localeCompare(b[0], 'de', { numeric: true })
    : (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'de', { numeric: true }));
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <div className="card">
      <h3>{title}</h3>
      {hint && <p className="hint">{hint}</p>}
      {rows.length ? (
        <ul className={`bars${pick ? ' pickable' : ''}`}>
          {rows.map(([label, n]) => {
            const inner = (
              <>
                <span className="bl">{format(label)}</span>
                <span className="bt"><span className="bf" style={{ width: `${(100 * n) / max}%` }} /></span>
                <span className="bv">{n}<small>{total ? ` · ${Math.round((100 * n) / total)} %` : ''}</small></span>
              </>
            );
            return (
              <li key={label}>
                {pick ? (
                  <button type="button" className={`brow${pick.selected === label ? ' sel' : ''}`} aria-pressed={pick.selected === label}
                    title="Szenen dazu anzeigen" onClick={() => pick.onPick(label)}>{inner}</button>
                ) : <div className="brow">{inner}</div>}
              </li>
            );
          })}
        </ul>
      ) : <p className="empty">Keine Angaben.</p>}
      {without > 0 && (pick
        ? <button type="button" className={`foot fbtn${pick.selected === NONE ? ' sel' : ''}`} aria-pressed={pick.selected === NONE} onClick={() => pick.onPick(NONE)}>{without} ohne Angabe</button>
        : <p className="foot">{without} ohne Angabe</p>)}
    </div>
  );
}
