import { useEffect, useRef, useState } from 'react';
import type { ExportItem } from '../lib/videoExport';

const safeName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim();

/**
 * Leiste im Szenen-Popup: die angehakten Szenen als EINE Videodatei (MP4) speichern.
 * Läuft komplett im Browser, nichts wird hochgeladen.
 */
export default function VideoExport({ items, fileName }: { items: ExportItem[]; fileName: string }) {
  const [overlay, setOverlay] = useState(true);
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState<{ done: number; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ url: string; name: string; size: number } | null>(null);
  const abort = useRef<AbortController | null>(null);

  // Beim Schließen des Popups laufenden Export abbrechen und Datei freigeben
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  const start = async () => {
    setError(null); setResult(null); setBusy(true); setProg({ done: 0, text: 'Wird vorbereitet …' });
    const ctrl = new AbortController(); abort.current = ctrl;
    try {
      const { exportScenes } = await import('../lib/videoExport');
      const blob = await exportScenes(items, { overlay, signal: ctrl.signal, onProgress: (done, text) => setProg({ done, text }) });
      const name = `${safeName(fileName)}.mp4`;
      const url = URL.createObjectURL(blob);
      setResult({ url, name, size: blob.size });
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError((e as Error).message || 'Das Video konnte nicht erstellt werden.');
    } finally {
      setBusy(false); setProg(null); abort.current = null;
    }
  };

  return (
    <div className="vexp noprint">
      {!busy ? (
        <>
          <button type="button" className="btn y" disabled={!items.length} onClick={start}
            title="Die angehakten Szenen nacheinander als eine MP4-Datei speichern">
            🎬 {items.length === 1 ? '1 Szene' : `${items.length} Szenen`} als Video exportieren
          </button>
          <label className="vexp-opt"><input type="checkbox" checked={overlay} onChange={(e) => setOverlay(e.target.checked)} /> Titel einblenden</label>
          {result
            ? <span className="vexp-ok">Fertig: <a href={result.url} download={result.name}>{result.name}</a> ({Math.round(result.size / 1e6)} MB)</span>
            : <span className="muted">Auswahl über die Häkchen in der Liste. MP4, 1080p, ohne Ton.</span>}
          {error && <span className="vexp-err">{error}</span>}
        </>
      ) : (
        <>
          <div className="vexp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((prog?.done ?? 0) * 100)}>
            <div style={{ width: `${Math.round((prog?.done ?? 0) * 100)}%` }} />
          </div>
          <span className="muted">{prog?.text} {Math.round((prog?.done ?? 0) * 100)} %</span>
          <button type="button" className="btn" onClick={() => abort.current?.abort()}>Abbrechen</button>
        </>
      )}
    </div>
  );
}
