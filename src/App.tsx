import { useCallback, useEffect, useState } from 'react';
import logo from './assets/logo.png';
import { fromDataTransfer, fromFileList, type LoadedPackage } from './lib/load';
import { readRealm, type RealmFile } from './lib/realm';
import { extractSportsCode, type SportsCodeData } from './lib/sportscode';
import DropZone from './components/DropZone';
import Players from './components/Players';
import Panel from './components/Panel';

/**
 * Bereiche der Auswertung. Neue Bereiche (z. B. Entstehung, Abschluss) hier ergänzen:
 * sie erscheinen dann automatisch in der Navigation oben.
 */
const SECTIONS = [
  { id: 'spieler', title: 'Spieler', render: (l: Loaded) => l.sc && <Players scenes={l.sc.scenes} clips={l.pkg.clips} /> },
] as const;

export interface Loaded { pkg: LoadedPackage; realm: RealmFile; sc: SportsCodeData | null; scError: string | null }

export default function App() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<string>(SECTIONS[0].id);

  const toggle = (id: string) => setClosed((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const goTo = (id: string) => {
    setActive(id);
    setClosed((c) => { const n = new Set(c); n.delete(id); return n; });
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const load = useCallback(async (get: () => Promise<LoadedPackage>) => {
    setBusy(true); setError(null);
    try {
      const pkg = await get();
      const realm = readRealm(pkg.realm);
      let sc: SportsCodeData | null = null; let scError: string | null = null;
      try { sc = extractSportsCode(realm); } catch (e) { scError = (e as Error).message; }
      setLoaded({ pkg, realm, sc, scError }); setClosed(new Set()); setActive(SECTIONS[0].id);
      window.scrollTo(0, 0);
    } catch (e) {
      setError((e as Error).message || String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  // Das ganze Fenster nimmt Pakete per Drag-and-drop an
  useEffect(() => {
    let depth = 0;
    const enter = (e: DragEvent) => { e.preventDefault(); depth++; setDragging(true); };
    const over = (e: DragEvent) => { e.preventDefault(); };
    const leave = () => { depth = Math.max(0, depth - 1); if (!depth) setDragging(false); };
    const drop = (e: DragEvent) => {
      e.preventDefault(); depth = 0; setDragging(false);
      const dt = e.dataTransfer; if (dt) void load(() => fromDataTransfer(dt));
    };
    window.addEventListener('dragenter', enter); window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave); window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter); window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave); window.removeEventListener('drop', drop);
    };
  }, [load]);

  const onFiles = (list: FileList | null) => { if (list && list.length) void load(() => fromFileList(list)); };

  return (
    <>
      <header className="top">
        <div className="wrap topin">
          <div className="brand">
            <img className="logo" src={logo} alt="BVB" width={48} height={48} />
            <div>
              <div className="word">Toranalyse</div>
              <div className="step">Tor- und Gegentoranalyse</div>
            </div>
          </div>
          {loaded && (
            <div className="actions">
              <span className="src">{loaded.pkg.source}</span>
              <button className="btn" type="button" onClick={() => { setLoaded(null); setError(null); }}>Anderes Paket laden</button>
            </div>
          )}
        </div>
      </header>
      {loaded && !loaded.scError && (
        <nav className="tabs noprint" aria-label="Bereiche">
          <div className="wrap tabsin">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} className={active === s.id ? 'on' : ''}
                onClick={(e) => { e.preventDefault(); goTo(s.id); }}>{s.title}</a>
            ))}
          </div>
        </nav>
      )}
      {loaded ? (
        <main className="wrap">
          {loaded.scError ? <div className="err">{loaded.scError}</div> : SECTIONS.map((s) => (
            <Panel key={s.id} id={s.id} title={s.title} open={!closed.has(s.id)} onToggle={() => toggle(s.id)}>
              {s.render(loaded)}
            </Panel>
          ))}
        </main>
      ) : (
        <main className="wrap">
          <DropZone busy={busy} error={error} dragging={dragging} onFiles={onFiles} />
        </main>
      )}
      {dragging && <div className="dropveil"><div>Loslassen zum Laden</div></div>}
    </>
  );
}
