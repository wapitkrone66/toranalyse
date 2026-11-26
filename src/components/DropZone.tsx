import { useRef } from 'react';

interface Props { busy: boolean; error: string | null; dragging: boolean; onFiles: (f: FileList | null) => void }

export default function DropZone({ busy, error, dragging, onFiles }: Props) {
  const dirRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <section>
      <div className={`drop${dragging ? ' over' : ''}`}>
        <div className="big">SportsCode-Paket<br /><b>hierher ziehen</b></div>
        <p className="lead" style={{ margin: 0 }}>Zum Beispiel „Tore und Gegentore.SCDatabase“. Die Daten werden nur hier im Browser gelesen und nirgends hochgeladen.</p>
        <div className="row">
          <button className="btn y" type="button" onClick={() => dirRef.current?.click()} disabled={busy}>Paket als Ordner auswählen</button>
          <button className="btn" type="button" onClick={() => fileRef.current?.click()} disabled={busy}>Realm.realm oder ZIP auswählen</button>
        </div>
        {busy && <div className="busy">Wird gelesen …</div>}
        {error && <div className="err" role="alert">{error}</div>}
      </div>
      <input ref={dirRef} type="file" hidden
        // @ts-expect-error webkitdirectory ist nicht in den React-Typen
        webkitdirectory="" onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }} />
      <input ref={fileRef} type="file" hidden accept=".realm,.zip,application/zip"
        onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }} />
      <div className="help">
        <div><b>Am einfachsten:</b> Das .SCDatabase-Paket aus dem Finder auf diese Seite ziehen.</div>
        <div><b>Wenn das nicht klappt:</b> Im Finder Rechtsklick auf das Paket → „Paketinhalt zeigen“ → Ordner „Database“ → die Datei „Realm.realm“ über den zweiten Knopf auswählen. Dann fehlen nur die Video-Infos.</div>
        <div><b>Zum Weitergeben:</b> Rechtsklick auf das Paket → „Komprimieren“. Die ZIP-Datei lässt sich ebenfalls laden.</div>
      </div>
    </section>
  );
}
