import { useEffect, useState } from 'react';
import type { VFile } from '../lib/load';

/**
 * Spielt den Clip einer Szene direkt aus dem geladenen Paket ab (nur lokal im Browser).
 * Mehrere Segmente einer Szene laufen nacheinander.
 */
export default function ClipPlayer({ id, files }: { id: string; files: VFile[] }) {
  const [segment, setSegment] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setSegment(0); }, [id]);

  useEffect(() => {
    const f = files[segment];
    setError(null); setUrl(null);
    if (!f) return;
    let objectUrl: string | null = null; let cancelled = false;
    (async () => {
      try {
        const raw = f.blob ? await f.blob() : new Blob([await f.read()]);
        // SportsCode-Clips sind H.264 in .mov; als video/mp4 ausgewiesen spielen sie auch in Chrome.
        const blob = new Blob([raw], { type: 'video/mp4' });
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      } catch {
        if (!cancelled) setError('Das Video konnte nicht gelesen werden.');
      }
    })();
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [id, segment]);

  return (
    <div className="vplayer">
      {!files.length ? <div className="vmsg">Zu dieser Szene liegt im Paket kein Video.</div>
        : error ? <div className="vmsg">{error}</div>
        : url ? (
          <video key={url} src={url} controls autoPlay playsInline
            onEnded={() => { if (segment < files.length - 1) setSegment(segment + 1); }}
            onError={() => setError('Dieses Video kann der Browser nicht abspielen. In Safari funktionieren SportsCode-Clips am zuverlässigsten.')} />
        ) : <div className="vmsg">Video wird geladen …</div>}
    </div>
  );
}
