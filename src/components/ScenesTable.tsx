import { useMemo, useState } from 'react';
import type { Loaded } from '../App';
import { fmtTime } from '../lib/format';

export default function ScenesTable({ data }: { data: Loaded }) {
  const { sc, pkg } = data;
  const [q, setQ] = useState('');
  const videoIds = useMemo(() => new Set((pkg.videos ?? []).map((v) => v.folder)), [pkg.videos]);
  const rowColor = useMemo(() => new Map((sc?.rows ?? []).map((r) => [r.name, r.color])), [sc]);
  const groups = useMemo(() => (sc?.groups ?? []).filter((g) => g.used.size > 0).map((g) => g.group), [sc]);
  const rows = useMemo(() => {
    if (!sc) return [];
    const needle = q.trim().toLowerCase();
    if (!needle) return sc.scenes;
    return sc.scenes.filter((s) => JSON.stringify(s).toLowerCase().includes(needle));
  }, [sc, q]);
  if (!sc) return null;
  return (
    <section id="szenen">
      <h2>Szenen</h2>
      <p className="lead">Eine Zeile pro Szene (Instanz) mit allen Feldern und allen gesetzten Labels, eine Spalte pro Labelgruppe. Leere Felder sind in SportsCode nicht gesetzt.</p>
      <div className="tools">
        <input type="search" placeholder="Suchen, z. B. Okeke oder ECKE" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Szenen durchsuchen" />
        <span className="n">{rows.length} von {sc.scenes.length} Szenen</span>
      </div>
      <div className="tbl">
        <table>
          <thead>
            <tr>
              <th>Key</th><th>Zeile</th><th>Timeline</th><th>Nr.</th><th>Start</th><th>Ende</th><th>Dauer</th><th>Notiz</th>
              {pkg.videos && <th>Video</th>}
              {groups.map((g) => <th key={g}>{g || '(ohne Name)'}<small>Labelgruppe</small></th>)}
              <th>Pfad</th><th>Szenen-ID</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.key}>
                <td className="num">{s.key}</td>
                <td><span className="sw" style={{ background: rowColor.get(s.row) || 'transparent' }} />{s.row}</td>
                <td>{s.timeline}</td>
                <td className="num">{s.number ?? '–'}</td>
                <td className="num" title={`${s.start} s`}>{fmtTime(s.start)}</td>
                <td className="num" title={`${s.end} s`}>{fmtTime(s.end)}</td>
                <td className="num">{s.start !== null && s.end !== null ? `${Math.round(s.end - s.start)} s` : '–'}</td>
                <td>{s.notes}</td>
                {pkg.videos && <td>{videoIds.has(s.id) ? 'ja' : <span className="bad">fehlt</span>}</td>}
                {groups.map((g) => {
                  const ls = s.labels[g];
                  return <td key={g} className={ls ? '' : 'empty'}>{ls ? ls.map((l, i) => <span className="lab" key={i}>{l}</span>) : '–'}</td>;
                })}
                <td className="mono" title={s.path}>{s.path}</td>
                <td className="mono">{s.id}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
