import { useState, type ReactNode } from 'react';
import logo from '../assets/logo.png';

/**
 * Einfacher Zugangsschutz: Code einmal pro Gerät eingeben, danach merkt sich der Browser das.
 * Nur ein leichter Schutz gegen zufällige Besucher, kein echtes Sicherheitsmerkmal
 * (der Code steht im ausgelieferten JavaScript).
 */
const CODE = '2222';
const KEY = 'toranalyse-entsperrt';
const read = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const write = (on: boolean) => { try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* privates Fenster */ } };

export function lockAgain() { write(false); window.location.reload(); }

export default function Lock({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(read);
  const [v, setV] = useState('');
  const [wrong, setWrong] = useState(false);
  if (open) return <>{children}</>;
  const change = (s: string) => {
    const d = s.replace(/\D/g, '').slice(0, CODE.length);
    setV(d); setWrong(false);
    // Kein Knopf nötig: bei richtigem Code sofort entsperren
    if (d === CODE) { write(true); setOpen(true); } else if (d.length === CODE.length) setWrong(true);
  };
  return (
    <main className="lock">
      <form className="lockbox" onSubmit={(e) => e.preventDefault()}>
        <img src={logo} alt="BVB" width={64} height={64} />
        <div className="word">Toranalyse</div>
        <label htmlFor="code" className="muted">Code eingeben</label>
        <input id="code" className={`lockin${wrong ? ' wrong' : ''}`} value={v} onChange={(e) => change(e.target.value)}
          inputMode="numeric" autoComplete="off" autoFocus type="password" maxLength={CODE.length} aria-invalid={wrong} />
        <p className="hint">{wrong ? 'Falscher Code.' : 'Nur einmal pro Gerät nötig.'}</p>
      </form>
    </main>
  );
}
