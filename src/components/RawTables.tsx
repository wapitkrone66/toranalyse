import type { Loaded } from '../App';
import type { CellValue } from '../lib/realm';
import { fmtNum } from '../lib/format';

const show = (v: CellValue | undefined): string => {
  if (v === null || v === undefined) return '';
  if (Array.isArray(v)) return `[${v.map(show).join(', ')}]`;
  if (typeof v === 'number') return fmtNum(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  return v;
};

export default function RawTables({ data }: { data: Loaded }) {
  return (
    <section id="tabellen">
      <h2>Rohe Tabellen</h2>
      <p className="lead">Jede Tabelle der Realm-Datenbank genau so, wie sie gespeichert ist. Verweise (Link) zeigen auf den Key einer Zeile in einer anderen Tabelle, zum Beispiel „labels“ in RealmInstance auf RealmLabel.</p>
      {data.realm.tables.map((t) => (
        <details className="raw" key={t.name}>
          <summary>{t.name}<span>{t.rows.length} Zeilen · {t.columns.length} Spalten</span></summary>
          {t.error && <div className="err">Tabelle konnte nicht gelesen werden: {t.error}</div>}
          <div className="tbl">
            <table>
              <thead><tr><th>Key</th>{t.columns.map((c) => <th key={c.name}>{c.name}<small>{c.typeName}{c.supported ? '' : ' (nicht lesbar)'}</small></th>)}</tr></thead>
              <tbody>
                {t.rows.map((r) => (
                  <tr key={r._key}>
                    <td className="num">{r._key}</td>
                    {t.columns.map((c) => <td key={c.name} className={typeof r[c.name] === 'number' ? 'num' : ''}>{show(r[c.name])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ))}
    </section>
  );
}
