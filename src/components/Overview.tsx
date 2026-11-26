import type { Loaded } from '../App';
import { fmtBytes } from '../lib/format';

export default function Overview({ data }: { data: Loaded }) {
  const { pkg, realm, sc, scError } = data;
  const timelines = sc ? new Set(sc.scenes.map((s) => s.timeline)).size : 0;
  const byRow = new Map<string, number>();
  sc?.scenes.forEach((s) => byRow.set(s.row, (byRow.get(s.row) ?? 0) + 1));
  const videoFolders = pkg.videos?.length ?? null;
  return (
    <section id="uebersicht">
      <h2>Übersicht</h2>
      <p className="lead">Alles, was in diesem Paket steckt. Darunter folgen die Szenen mit allen Labels, die Labelgruppen, die Video-Infos und zum Schluss jede Tabelle der Datenbank ungefiltert.</p>
      {scError && <div className="err">{scError}</div>}
      <div className="facts">
        <div className="fact y"><div className="l">Szenen</div><div className="v">{sc?.scenes.length ?? 0}</div></div>
        {[...byRow.entries()].map(([row, n]) => (
          <div className="fact" key={row}><div className="l">Zeile „{row || 'ohne Zeile'}“</div><div className="v">{n}</div></div>
        ))}
        <div className="fact"><div className="l">Timelines (Spiele)</div><div className="v">{timelines}</div></div>
        <div className="fact"><div className="l">Labelgruppen</div><div className="v">{sc?.groups.length ?? 0}</div></div>
        <div className="fact"><div className="l">Videoordner</div><div className="v">{videoFolders ?? '–'}</div></div>
        <div className="fact"><div className="l">Geladen über</div><div className="v s">{pkg.how}</div></div>
        <div className="fact"><div className="l">Datenbank</div><div className="v s">Realm.realm · {fmtBytes(pkg.realmSize)} · Dateiformat {realm.fileFormat}</div></div>
        <div className="fact"><div className="l">Tabellen</div><div className="v s">{realm.tables.map((t) => `${t.name.replace(/^class_/, '')} (${t.rows.length})`).join(', ')}</div></div>
      </div>
      {pkg.videos === null && <p className="note">Es wurde nur die Datei Realm.realm geladen, daher fehlen die Video-Infos. Für die Videos das ganze Paket hierher ziehen.</p>}
    </section>
  );
}
