import { useCallback, useEffect, useRef, useState } from 'react';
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
import { packageName } from './lib/naming';
import { lockAgain } from './components/Lock';
import type { Compare } from './components/Analysis';
import StaffPdf, { PlayerTable, printStaff } from './components/StaffPdf';

/**
 * Bereiche der Auswertung. Neue Bereiche (z. B. Entstehung, Abschluss) hier ergänzen:
 * sie erscheinen dann automatisch in der Navigation oben.
 */
interface SectionDef {
  id: string;
  title: string;
  /** Nur für eigene Tore sinnvoll (z. B. Spieler): bei Gegentoren deaktiviert. */
  onlyTore?: boolean;
  render: (l: Loaded, side: GoalType, ctx: { cmp: Compare | null; nameA: string }) => JSX.Element | null;
}
const SECTIONS: SectionDef[] = [
  { id: 'uebersicht', title: 'Übersicht', render: (l, side, c) => l.sc && <Overview scenes={l.sc.scenes} side={side} clips={l.pkg.clips} {...c} /> },
  { id: 'abschluesse', title: 'Abschlüsse', render: (l, side, c) => l.sc && <Shots scenes={l.sc.scenes} side={side} clips={l.pkg.clips} {...c} /> },
  { id: 'assists', title: 'Assists', render: (l, side, c) => l.sc && <Assists scenes={l.sc.scenes} side={side} clips={l.pkg.clips} {...c} /> },
  { id: 'spieler', title: 'Spieler', onlyTore: true, render: (l) => l.sc && <Players scenes={l.sc.scenes} clips={l.pkg.clips} /> },
];

export interface Loaded { pkg: LoadedPackage; realm: RealmFile; sc: SportsCodeData | null; scError: string | null }

/** Name eines Pakets, per Klick änderbar. */
function NameEdit({ value, onChange, cls }: { value: string; onChange: (v: string) => void; cls: string }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(value);
  useEffect(() => { setV(value); }, [value]);
  if (edit) {
    const done = () => { setEdit(false); if (v.trim()) onChange(v.trim()); else setV(value); };
    return <input className={`nameedit ${cls}`} value={v} autoFocus onChange={(e) => setV(e.target.value)} onBlur={done}
      onKeyDown={(e) => { if (e.key === 'Enter') done(); if (e.key === 'Escape') { setV(value); setEdit(false); } }} aria-label="Name des Pakets" />;
  }
  return <button type="button" className={`namebtn ${cls}`} onClick={() => setEdit(true)} title="Namen ändern"><span className="sw" />{value} <span aria-hidden="true">✎</span></button>;
}

export default function App() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<string>(SECTIONS[0].id);
  /** Tore oder Gegentore – es wird nie beides zusammen angezeigt. */
  const [side, setSide] = useState<GoalType>('tor');
  /** Vergleichspaket (zweite Datenbank) und Namen beider Pakete. */
  const [cmpL, setCmpL] = useState<Loaded | null>(null);
  const [cmpOn, setCmpOn] = useState(true);
  const [names, setNames] = useState<[string, string]>(['', '']);
  const [cmpLoader, setCmpLoader] = useState(false);
  const target = useRef<'A' | 'B'>('A');
  useEffect(() => { target.current = cmpLoader ? 'B' : 'A'; }, [cmpLoader]);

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
      const name = packageName(sc?.scenes ?? [], pkg.source);
      if (target.current === 'B') {
        if (scError || !sc) throw new Error(scError ?? 'Das Vergleichspaket konnte nicht gelesen werden.');
        setCmpL({ pkg, realm, sc, scError }); setCmpOn(true); setCmpLoader(false);
        setNames((n) => [n[0], name === n[0] ? `${name} (Vergleich)` : name]);
        return;
      }
      setLoaded({ pkg, realm, sc, scError }); setClosed(new Set()); setActive(SECTIONS[0].id); setSide('tor');
      setNames((n) => [name, n[1]]);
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
              {!cmpL
                ? <button className="btn y" type="button" onClick={() => { setError(null); setCmpLoader(true); }}>Vergleichspaket laden</button>
                : <button className="btn" type="button" onClick={() => setCmpL(null)} title={`${cmpL.pkg.source} entfernen`}>Vergleich entfernen</button>}
              {!loaded.scError && <button className="btn y" type="button" onClick={() => printStaff(names[0])}
                title="Tore und Gegentore als PDF (im Druckdialog „Als PDF sichern“ wählen). Geschlossene Bereiche fehlen im PDF.">PDF für Staff</button>}
              <button className="btn" type="button" onClick={() => { setLoaded(null); setCmpL(null); setError(null); }}>Anderes Paket laden</button>
            </div>
          )}
          <button className={`btn lockbtn${loaded ? '' : ' alone'}`} type="button" onClick={lockAgain} title="Auf diesem Gerät wieder sperren">Sperren</button>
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
            {cmpL && (
              <div className="legend">
                <label className="cmpsw"><input type="checkbox" checked={cmpOn} onChange={(e) => setCmpOn(e.target.checked)} /> Vergleich</label>
                {cmpOn && <>
                  <NameEdit cls="a" value={names[0]} onChange={(v) => setNames((n) => [v, n[1]])} />
                  <span className="muted">gegen</span>
                  <NameEdit cls="b" value={names[1]} onChange={(v) => setNames((n) => [n[0], v])} />
                </>}
              </div>
            )}
          </div>
        </nav>
      )}
      {loaded ? (
        <main className="wrap">
          {loaded.scError ? <div className="err">{loaded.scError}</div> : SECTIONS.map((s) => (
            <Panel key={s.id} id={s.id} title={s.title} info={s.onlyTore ? undefined : (side === 'tor' ? 'Tore' : 'Gegentore')}
              open={!closed.has(s.id)} onToggle={() => toggle(s.id)}
              disabled={s.onlyTore && side !== 'tor' ? 'Nur bei Toren verfügbar. Oben auf „Tore“ umschalten.' : undefined}>
              {s.render(loaded, side, {
                nameA: names[0],
                cmp: cmpL?.sc && cmpOn ? { scenes: cmpL.sc.scenes, clips: cmpL.pkg.clips, name: names[1] } : null,
              })}
            </Panel>
          ))}
        </main>
      ) : (
        <main className="wrap">
          <DropZone busy={busy} error={error} dragging={dragging} onFiles={onFiles} />
        </main>
      )}
      {loaded?.sc && (() => {
        const sc = loaded.sc;
        const cmp: Compare | null = cmpL?.sc && cmpOn ? { scenes: cmpL.sc.scenes, clips: cmpL.pkg.clips, name: names[1] } : null;
        return (
          <StaffPdf scenes={sc.scenes} name={names[0]} cmpName={cmp?.name ?? null}
            sections={SECTIONS.filter((s) => !closed.has(s.id)).map((s) => ({
              id: s.id, title: s.title, onlyTore: s.onlyTore,
              render: (side) => (s.id === 'spieler' ? <PlayerTable scenes={sc.scenes} /> : s.render(loaded, side, { cmp, nameA: names[0] })),
            }))} />
        );
      })()}
      {cmpLoader && (
        <div className="vmodal" role="dialog" aria-modal="true" aria-label="Vergleichspaket laden" onClick={(e) => { if (e.target === e.currentTarget) setCmpLoader(false); }}>
          <div className="vbox">
            <div className="vhead">
              <div>
                <div className="vtitle">Vergleichspaket laden</div>
                <div className="vsub">Zum Beispiel die Vorsaison. Alle Cards zeigen dann die Anteile beider Pakete nebeneinander.</div>
              </div>
              <button type="button" className="btn" onClick={() => setCmpLoader(false)} aria-label="Schließen">✕</button>
            </div>
            <DropZone busy={busy} error={error} dragging={dragging} onFiles={onFiles} />
          </div>
        </div>
      )}
      {dragging && <div className="dropveil"><div>{cmpLoader ? 'Loslassen: Vergleichspaket laden' : 'Loslassen zum Laden'}</div></div>}
    </>
  );
}
