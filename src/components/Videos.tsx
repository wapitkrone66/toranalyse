import type { Loaded } from '../App';
import { fmtBytes } from '../lib/format';

export default function Videos({ data }: { data: Loaded }) {
  const { pkg, sc } = data;
  const sceneById = new Map((sc?.scenes ?? []).map((s) => [s.id, s]));
  return (
    <section id="videos">
      <h2>Videos</h2>
      {pkg.videos === null ? (
        <p className="lead">Nicht verfügbar, weil nur Realm.realm geladen wurde.</p>
      ) : (
        <>
          <p className="lead">Pro Ordner in „Videos“ die Angaben aus video.json und stream.json sowie die vorhandenen Dateien. Der Ordnername ist die Szenen-ID. Die Videodateien selbst werden nicht geöffnet.</p>
          <div className="tbl">
            <table>
              <thead><tr><th>Ordner</th><th>Gehört zu Szene</th><th>video.json</th><th>Streams</th><th>Segmente laut stream.json</th><th>Vorhandene Dateien</th></tr></thead>
              <tbody>
                {pkg.videos.map((v) => {
                  const s = sceneById.get(v.folder);
                  return (
                    <tr key={v.folder}>
                      <td className="mono">{v.folder}</td>
                      <td>{s ? `${s.timeline} · ${s.row} ${s.number ?? ''}` : <span className="note">keine Szene (z. B. gelöscht)</span>}</td>
                      <td className="mono">{JSON.stringify(v.videoJson)}</td>
                      <td>{v.streams.map((st) => st.name).join(', ')}</td>
                      <td>{v.streams.map((st) => {
                        const segs = (st.json as { segments?: { fileName?: string }[] } | null)?.segments ?? [];
                        return segs.map((x) => x.fileName).join(', ');
                      }).join(' | ')}</td>
                      <td>{v.streams.flatMap((st) => st.files.map((f) => `${f.name} (${f.size < 0 ? 'nicht lesbar' : fmtBytes(f.size)})`)).join(', ') || '–'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
