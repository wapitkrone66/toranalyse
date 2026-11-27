import { useEffect, useState } from 'react';
import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { countGroup, isAssistGroup, isScorerGroup, labelsOf, norm, parsePlayer, partners, pretty, techniqueDetail, type Player } from '../lib/players';
import Bars, { NONE, NONE_TEXT, type Pick } from './Bars';
import Pitch from './Pitch';
import { PlayerBadge } from './Players';
import VideoModal, { type ClipItem } from './VideoModal';

const is = (...names: string[]) => (g: string) => names.includes(g);
const playerName = (label: string) => { const p = parsePlayer(label); return p.number ? `#${p.number} ${p.name}` : p.name; };
const first = (s: Scene, ...names: string[]) => labelsOf(s, is(...names)).map(pretty).join(', ');

type Role = 'Tor' | 'Assist';
/** Ausgewählter Wert in einer Card, z. B. „Fuß oder Kopf: Linker Fuß“. */
interface Filter { card: string; key: string; role: Role; text: string; test: (s: Scene) => boolean }

function Scenes({ goals, assists, clips, playerLabel, filter, onClear }: {
  goals: Scene[]; assists: Scene[]; clips: Map<string, VFile[]>; playerLabel: string; filter: Filter | null; onClear: () => void;
}) {
  const rows = [...goals.map((s) => ({ s, role: 'Tor' as Role })), ...assists.map((s) => ({ s, role: 'Assist' as Role }))]
    .filter(({ s, role }) => !filter || (role === filter.role && filter.test(s)))
    .sort((a, b) => a.s.key - b.s.key);
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => { setOpen(null); }, [filter]);
  const items: ClipItem[] = rows.map(({ s, role }) => ({
    id: s.id,
    title: `${role} von ${playerLabel}${first(s, 'SPIELMINUTE') ? ` · ${first(s, 'SPIELMINUTE')}. Min.` : ''}`,
    sub: [s.timeline, role === 'Tor' ? first(s, 'ABSCHLUSSTECHNIK') : first(s, 'ASSISTART'), s.notes].filter(Boolean).join(' · '),
  }));
  const anyVideo = rows.some(({ s }) => clips.has(s.id));
  return (
    <div className="card wide" id="szenen">
      <h3>{filter ? 'Szenen' : 'Alle Szenen'} <span className="cnt">{rows.length}</span></h3>
      {filter && (
        <div className="fchip">
          <span>Gefiltert: <b>{filter.text}</b> · {rows.length} {filter.role === 'Tor' ? (rows.length === 1 ? 'Tor' : 'Tore') : (rows.length === 1 ? 'Assist' : 'Assists')}</span>
          <button type="button" className="btn noprint" onClick={onClear}>Alle Szenen zeigen ✕</button>
        </div>
      )}
      {anyVideo ? <p className="hint noprint">Auf ▶ klicken, um den Clip anzusehen.</p>
        : <p className="hint noprint">Im geladenen Paket sind keine Videos. Zum Ansehen das ganze .SCDatabase-Paket laden.</p>}
      <div className="tbl">
        <table>
          <thead><tr><th className="noprint">Video</th><th>Spiel</th><th>Minute</th><th>Rolle</th><th>Mit</th><th>Technik / Assistart</th><th>Zone</th><th>Entstehung</th><th>Notiz</th></tr></thead>
          <tbody>
            {rows.map(({ s, role }, i) => (
              <tr key={`${role}-${s.key}`}>
                <td className="noprint">
                  {clips.has(s.id)
                    ? <button type="button" className="play" onClick={() => setOpen(i)} aria-label={`Video abspielen: ${items[i].title}`}>▶</button>
                    : <span className="muted" title="Kein Video im Paket">–</span>}
                </td>
                <td>{s.timeline || '–'}</td>
                <td className="num">{first(s, 'SPIELMINUTE') || '–'}</td>
                <td><span className={`role ${role === 'Tor' ? 't' : 'a'}`}>{role}</span></td>
                <td>{(role === 'Tor' ? labelsOf(s, isAssistGroup) : labelsOf(s, isScorerGroup)).map(playerName).join(', ') || '–'}</td>
                <td>{role === 'Tor' ? first(s, 'ABSCHLUSSTECHNIK') : first(s, 'ASSISTART')}</td>
                <td className="num">{role === 'Tor' ? first(s, 'ABSCHLUSSZONE') : first(s, 'ASSISTZONE')}</td>
                <td>{first(s, 'SCHWIERIGKEITSGRAD') || '–'}</td>
                <td className="muted">{s.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open !== null && <VideoModal items={items} index={open} clips={clips} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** Druckt nur das Profil; im Druckdialog „Als PDF sichern“ wählen. Der Dateiname kommt aus dem Seitentitel. */
function savePdf(name: string) {
  const old = document.title;
  document.title = `Spielerprofil ${name}`;
  const restore = () => { document.title = old; window.removeEventListener('afterprint', restore); };
  window.addEventListener('afterprint', restore);
  window.print();
  setTimeout(restore, 1000);
}

export default function PlayerDetail({ player: p, clips, onBack }: { player: Player; clips: Map<string, VFile[]>; onBack: () => void }) {
  const G = p.goals, A = p.assists;
  const g = (name: string) => countGroup(G, is(name));
  const a = (name: string) => countGroup(A, is(name));
  const zoneG = g('ABSCHLUSSZONE'), zoneA = a('ASSISTZONE');
  const tech = g('ABSCHLUSSTECHNIK');

  const [filter, setFilter] = useState<Filter | null>(null);
  useEffect(() => { setFilter(null); }, [p.label]);
  /**
   * Macht eine Card anklickbar. Ein Klick filtert die Szenenliste auf die Tore/Assists
   * mit diesem Wert, ein zweiter Klick auf denselben Wert hebt den Filter auf.
   */
  const pk = (card: string, role: Role, groups: (g: string) => boolean, format: (l: string) => string = pretty,
    test?: (key: string) => (s: Scene) => boolean): Pick => ({
    selected: filter?.card === card ? filter.key : null,
    onPick: (key) => {
      if (filter?.card === card && filter.key === key) { setFilter(null); return; }
      setFilter({
        card, key, role,
        text: `${card}: ${key === NONE ? NONE_TEXT : format(key)}`,
        test: key === NONE ? (s) => labelsOf(s, groups).length === 0 : test ? test(key) : (s) => labelsOf(s, groups).includes(key),
      });
      requestAnimationFrame(() => document.getElementById('szenen')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    },
  });
  const techTest = (key: string) => (s: Scene) => Object.entries(s.labels).some(([grp, ls]) =>
    (norm(grp) === 'LINKERFUSS' || norm(grp) === 'RECHTERFUSS') && ls.some((l) => `${pretty(grp)} · ${pretty(l)}` === key));

  return (
    <div className="profile">
      <div className="dbar noprint">
        <button type="button" className="back" onClick={onBack}>← Alle Spieler</button>
        <div className="dbtns">
          <button type="button" className="btn y" onClick={() => savePdf(p.name || p.label)}>Als PDF speichern</button>
          <button type="button" className="btn x" onClick={onBack} aria-label="Profil schließen" title="Profil schließen">✕</button>
        </div>
      </div>
      <div className="phead">
        <PlayerBadge p={p} big />
        <div>
          <h2>{p.name || p.label}</h2>
          <p className="lead">Label in SportsCode: „{p.label}“</p>
        </div>
        <div className="pstats big">
          <span><b>{G.length}</b>Tore</span>
          <span><b>{A.length}</b>Assists</span>
          <span className="sp"><b>{G.length + A.length}</b>Scorer</span>
        </div>
      </div>

      {G.length > 0 && (
        <>
          <h3 className="sec">Tore <span>{G.length}</span></h3>
          <div className="grid">
            <Bars title="Fuß oder Kopf" counts={tech.counts} total={G.length} without={tech.without} pick={pk('Fuß oder Kopf', 'Tor', is('ABSCHLUSSTECHNIK'))} />
            <Bars title="Technik im Detail" counts={techniqueDetail(G)} total={G.length} pick={pk('Technik', 'Tor', is('LINKERFUSS', 'RECHTERFUSS'), (l) => l, techTest)} />
            <Pitch title="Abschlusszone" kind="abschluss" counts={zoneG.counts} without={zoneG.without} pick={pk('Abschlusszone', 'Tor', is('ABSCHLUSSZONE'), (z) => `Zone ${z}`)} />
            <Bars title="Kontakte vor dem Abschluss" order="natural" {...cw(g('ABSCHLUSSKONTAKTE'))} total={G.length} pick={pk('Kontakte', 'Tor', is('ABSCHLUSSKONTAKTE'))} />
            <Bars title="Gegnerdruck" {...cw(g('GEGNERDRUCK'))} total={G.length} pick={pk('Gegnerdruck', 'Tor', is('GEGNERDRUCK'))} />
            <Bars title="Entstehung" hint="Schwierigkeitsgrad, Mehrfachnennung möglich" {...cw(g('SCHWIERIGKEITSGRAD'))} total={G.length} pick={pk('Entstehung', 'Tor', is('SCHWIERIGKEITSGRAD'))} />
            <Bars title="Vorbereitet von" counts={partners(G, isAssistGroup)} total={G.length} format={playerName}
              without={G.filter((s) => labelsOf(s, isAssistGroup).length === 0).length} pick={pk('Vorbereitet von', 'Tor', isAssistGroup, playerName)} />
          </div>
        </>
      )}

      {A.length > 0 && (
        <>
          <h3 className="sec">Assists <span>{A.length}</span></h3>
          <div className="grid">
            <Bars title="Assistart" {...cw(a('ASSISTART'))} total={A.length} pick={pk('Assistart', 'Assist', is('ASSISTART'))} />
            <Bars title="Key-Assist" hint="Aktion, die den Assist möglich gemacht hat" {...cw(a('KEYASSIST'))} total={A.length} pick={pk('Key-Assist', 'Assist', is('KEYASSIST'))} />
            <Pitch title="Assistzone" kind="assist" counts={zoneA.counts} without={zoneA.without} pick={pk('Assistzone', 'Assist', is('ASSISTZONE'), (z) => `Zone ${z}`)} />
            <Bars title="Vorlagen für" counts={partners(A, isScorerGroup)} total={A.length} format={playerName} pick={pk('Vorlagen für', 'Assist', isScorerGroup, playerName)} />
          </div>
        </>
      )}

      <div className="grid"><Scenes goals={G} assists={A} clips={clips} playerLabel={p.name || p.label} filter={filter} onClear={() => setFilter(null)} /></div>
    </div>
  );
}

const cw = (c: { counts: Map<string, number>; without: number }) => ({ counts: c.counts, without: c.without });
