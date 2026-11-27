import { useEffect, useRef, useState } from 'react';
import type { VFile } from '../lib/load';

export interface ClipItem { id: string; title: string; sub?: string }

/**
 * Spielt den Clip einer Szene direkt aus dem geladenen Paket ab (nur lokal im Browser).
 * Mehrere Segmente einer Szene laufen nacheinander. Mit ← / → geht es zur vorherigen
 * oder nächsten Szene der Liste, Esc schließt.
 */
export default function VideoModal({ items, index, clips, onIndex, onClose }: {
  items: ClipItem[]; index: number; clips: Map<string, VFile[]>;
  onIndex: (i: number) => void; onClose: () => void;
}) {
  const item = items[index];
  const files = clips.get(item.id) ?? [];
  const [segment, setSegment] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => { setSegment(0); }, [item.id]);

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
  }, [item.id, segment]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1);
      if (e.key === 'ArrowRight' && index < items.length - 1) onIndex(index + 1);
    };
    window.addEventListener('keydown', key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = prev; };
  }, [index, items.length, onClose, onIndex]);

  return (
    <div className="vmodal" role="dialog" aria-modal="true" aria-label={item.title} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="vbox">
        <div className="vhead">
          <div>
            <div className="vtitle">{item.title}</div>
            {item.sub && <div className="vsub">{item.sub}</div>}
          </div>
          <button type="button" className="btn" onClick={onClose} aria-label="Schließen">✕</button>
        </div>
        <div className="vplayer">
          {!files.length ? (
            <div className="vmsg">Zu dieser Szene liegt im Paket kein Video.</div>
          ) : error ? (
            <div className="vmsg">{error}</div>
          ) : url ? (
            <video ref={videoRef} key={url} src={url} controls autoPlay playsInline
              onEnded={() => { if (segment < files.length - 1) setSegment(segment + 1); }}
              onError={() => setError('Dieses Video kann der Browser nicht abspielen. In Safari funktionieren SportsCode-Clips am zuverlässigsten.')} />
          ) : (
            <div className="vmsg">Video wird geladen …</div>
          )}
        </div>
        <div className="vnav">
          <button type="button" className="btn" disabled={index === 0} onClick={() => onIndex(index - 1)}>← Vorherige Szene</button>
          <span className="muted">{index + 1} / {items.length}</span>
          <button type="button" className="btn" disabled={index === items.length - 1} onClick={() => onIndex(index + 1)}>Nächste Szene →</button>
        </div>
      </div>
    </div>
  );
}
