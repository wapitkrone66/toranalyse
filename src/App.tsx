import { useCallback, useEffect, useState } from 'react';
import logo from './assets/logo.png';
import { fromDataTransfer, fromFileList, type LoadedPackage } from './lib/load';
import { readRealm, type RealmFile } from './lib/realm';
import { extractSportsCode, type SportsCodeData } from './lib/sportscode';
import DropZone from './components/DropZone';
import Players from './components/Players';
import Panel from './components/Panel';
import Overview from './components/Overview';
import Shots from './components/Shots';
import Assists from './components/Assists';
import type { GoalType } from './lib/players';

/**
 * Bereiche der Auswertung. Neue Bereiche (z. B. Entstehung, Abschluss) hier ergänzen:
 * sie erscheinen dann automatisch in der Navigation oben.
 */
interface SectionDef {
  id: string;
  title: string;
  /** Nur für eigene Tore sinnvoll (z. B. Spieler): bei Gegentoren deaktiviert. */
  onlyTore?: boolean;
  render: (l: Loaded, side: GoalType) => JSX.Element | null;
}
const SECTIONS: SectionDef[] = [
  { id: 'uebersicht', title: 'Übersicht', render: (l, side) => l.sc && <Overview scenes={l.sc.scenes} side={side} clips={l.pkg.clips} /> },
  { id: 'abschluesse', title: 'Abschlüsse', render: (l, side) => l.sc && <Shots scenes={l.sc.scenes} side={side} clips={l.pkg.clips} /> },
  { id: 'assists', title: 'Assists', render: (l, side) => l.sc && <Assists scenes={l.sc.scenes} side={side} clips={l.pkg.clips} /> },
  { id: 'spieler', title: 'Spieler', onlyTore: true, render: (l) => l.sc && <Players scenes={l.sc.scenes} clips={l.pkg.clips} /> },
];

export interface Loaded { pkg: LoadedPackage; realm: RealmFile; sc: SportsCodeData | null; scError: string | null }

export default function App() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<string>(SECTIONS[0].id);
  /** Tore oder Gegentore – es wird nie beides zusammen angezeigt. */
  const [side, setSide] = useState<GoalType>('tor');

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
      setLoaded({ pkg, realm, sc, scError }); setClosed(new Set()); setActive(SECTIONS[0].id); setSide('tor');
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
            <div className="sidesw" role="group" aria-label="Tore oder Gegentore">
              {(['tor', 'gegentor'] as const).map((v) => (
                <button key={v} type="button" className={side === v ? 'on' : ''} aria-pressed={side === v}
                  onClick={() => setSide(v)}>{v === 'tor' ? 'Tore' : 'Gegentore'}</button>
              ))}
            </div>
            {SECTIONS.map((s) => {
              const off = s.onlyTore && side !== 'tor';
              return (
                <a key={s.id} href={`#${s.id}`} className={`${active === s.id && !off ? 'on' : ''}${off ? ' off' : ''}`}
                  aria-disabled={off || undefined} title={off ? 'Nur bei Toren verfügbar' : undefined}
                  onClick={(e) => { e.preventDefault(); if (!off) goTo(s.id); }}>{s.title}</a>
              );
            })}
          </div>
        </nav>
      )}
      {loaded ? (
        <main className="wrap">
          {loaded.scError ? <div className="err">{loaded.scError}</div> : SECTIONS.map((s) => (
            <Panel key={s.id} id={s.id} title={s.title} info={s.onlyTore ? undefined : (side === 'tor' ? 'Tore' : 'Gegentore')}
              open={!closed.has(s.id)} onToggle={() => toggle(s.id)}
              disabled={s.onlyTore && side !== 'tor' ? 'Nur bei Toren verfügbar. Oben auf „Tore“ umschalten.' : undefined}>
              {s.render(loaded, side)}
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
