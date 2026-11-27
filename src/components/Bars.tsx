import { pretty } from '../lib/players';

interface Props { title: string; counts: Map<string, number>; total: number; without?: number; order?: 'count' | 'natural'; format?: (l: string) => string; hint?: string }

/** Horizontale Balken: ein Balken pro Label, Länge im Verhältnis zur Anzahl Szenen. */
export default function Bars({ title, counts, total, without = 0, order = 'count', format = pretty, hint }: Props) {
  const rows = [...counts.entries()].sort(order === 'natural'
    ? (a, b) => a[0].localeCompare(b[0], 'de', { numeric: true })
    : (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'de', { numeric: true }));
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <div className="card">
      <h3>{title}</h3>
      {hint && <p className="hint">{hint}</p>}
      {rows.length ? (
        <ul className="bars">
          {rows.map(([label, n]) => (
            <li key={label}>
              <span className="bl">{format(label)}</span>
              <span className="bt"><span className="bf" style={{ width: `${(100 * n) / max}%` }} /></span>
              <span className="bv">{n}<small>{total ? ` · ${Math.round((100 * n) / total)} %` : ''}</small></span>
            </li>
          ))}
        </ul>
      ) : <p className="empty">Keine Angaben.</p>}
      {without > 0 && <p className="foot">{without} ohne Angabe</p>}
    </div>
  );
}
