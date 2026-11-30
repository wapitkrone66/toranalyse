import { useEffect, useRef, useState } from 'react';
import type { VFile } from '../lib/load';

const FRAME = 1 / 25; // SportsCode-Clips haben meist 25 Bilder pro Sekunde
const SPEEDS = [0.25, 0.5, 1, 2];
const fmt = (t: number) => {
  if (!Number.isFinite(t)) return '0:00.0';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};

/**
 * Spielt den Clip einer Szene direkt aus dem geladenen Paket ab (nur lokal im Browser).
 * Eigene Steuerung zum genauen Spulen: Zeitleiste, ±1 s / ±5 s, Einzelbild, Tempo.
 * Tasten: Leertaste Start/Pause, ← → 1 s (mit Umschalt 5 s), , . ein Bild.
 * Mehrere Segmente einer Szene laufen nacheinander.
 */
export default function ClipPlayer({ id, files }: { id: string; files: VFile[] }) {
  const [segment, setSegment] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const v = useRef<HTMLVideoElement>(null);

  useEffect(() => { setSegment(0); }, [id]);

  useEffect(() => {
    const f = files[segment];
    setError(null); setUrl(null); setTime(0); setDur(0);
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

  // Zeitleiste flüssig mitlaufen lassen
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => { if (v.current) setTime(v.current.currentTime); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  useEffect(() => { if (v.current) v.current.playbackRate = speed; }, [speed, url]);

  const seek = (t: number) => {
    const el = v.current; if (!el) return;
    const to = Math.min(Math.max(0, t), el.duration || 0);
    el.currentTime = to; setTime(to);
  };
  const step = (d: number) => { const el = v.current; if (!el) return; el.pause(); seek(el.currentTime + d); };
  const jump = (d: number) => { const el = v.current; if (el) seek(el.currentTime + d); };
  const toggle = () => { const el = v.current; if (!el) return; if (el.paused) void el.play(); else el.pause(); };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' && (t as HTMLInputElement).type !== 'range' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      if (e.key === ' ') { e.preventDefault(); toggle(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); jump(e.shiftKey ? -5 : -1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); jump(e.shiftKey ? 5 : 1); }
      else if (e.key === ',') step(-FRAME);
      else if (e.key === '.') step(FRAME);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  return (
    <div className="clip">
      <div className="vplayer">
        {!files.length ? <div className="vmsg">Zu dieser Szene liegt im Paket kein Video.</div>
          : error ? <div className="vmsg">{error}</div>
          : url ? (
            <video ref={v} key={url} src={url} autoPlay playsInline onClick={toggle}
              onLoadedMetadata={(e) => { setDur(e.currentTarget.duration); e.currentTarget.playbackRate = speed; }}
              onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); if (v.current) setTime(v.current.currentTime); }}
              onSeeked={(e) => setTime(e.currentTarget.currentTime)}
              onEnded={() => { setPlaying(false); if (segment < files.length - 1) setSegment(segment + 1); }}
              onError={() => setError('Dieses Video kann der Browser nicht abspielen. In Safari funktionieren SportsCode-Clips am zuverlässigsten.')} />
          ) : <div className="vmsg">Video wird geladen …</div>}
      </div>
      {url && !error && (
        <div className="vctl">
          <input className="scrub" type="range" min={0} max={dur || 0} step={0.01} value={Math.min(time, dur || 0)} aria-label="Zeitleiste"
            onChange={(e) => seek(Number(e.target.value))}
            onPointerDown={() => v.current?.pause()} />
          <div className="vbtns">
            <button type="button" className="vb" onClick={() => jump(-5)} title="5 Sekunden zurück (Umschalt + ←)">−5 s</button>
            <button type="button" className="vb" onClick={() => jump(-1)} title="1 Sekunde zurück (←)">−1 s</button>
            <button type="button" className="vb" onClick={() => step(-FRAME)} title="Ein Bild zurück (,)">◀︎ Bild</button>
            <button type="button" className="vb play-b" onClick={toggle} title="Start/Pause (Leertaste)" aria-label={playing ? 'Pause' : 'Abspielen'}>{playing ? '❚❚' : '▶'}</button>
            <button type="button" className="vb" onClick={() => step(FRAME)} title="Ein Bild vor (.)">Bild ▶︎</button>
            <button type="button" className="vb" onClick={() => jump(1)} title="1 Sekunde vor (→)">+1 s</button>
            <button type="button" className="vb" onClick={() => jump(5)} title="5 Sekunden vor (Umschalt + →)">+5 s</button>
            <span className="vtime">{fmt(time)} / {fmt(dur)}</span>
            <button type="button" className="vb" title="Vollbild" onClick={() => {
              const el = v.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
              if (!el) return;
              if (el.requestFullscreen) void el.requestFullscreen().catch(() => el.webkitEnterFullscreen?.());
              else el.webkitEnterFullscreen?.();
            }}>⛶ Vollbild</button>
            <span className="vspeed" role="group" aria-label="Tempo">
              {SPEEDS.map((sp) => (
                <button key={sp} type="button" className={`vb${speed === sp ? ' on' : ''}`} aria-pressed={speed === sp} onClick={() => setSpeed(sp)}>
                  {String(sp).replace('.', ',')}×
                </button>
              ))}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
