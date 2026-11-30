import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { countGroup, isAssistGroup, isScorerGroup, labelsOf, norm, parsePlayer, partners, pretty, techniqueDetail, type Player } from '../lib/players';
import Bars from './Bars';
import Pitch from './Pitch';
import { PlayerBadge } from './Players';
import SceneList, { usePicker, type Column, type SceneRow } from './SceneList';

const is = (...names: string[]) => (g: string) => names.includes(g);
const playerName = (label: string) => { const p = parsePlayer(label); return p.number ? `#${p.number} ${p.name}` : p.name; };
const first = (s: Scene, ...names: string[]) => labelsOf(s, is(...names)).map(pretty).join(', ');

type Role = 'Tor' | 'Assist';

const COLUMNS: Column[] = [
  { head: 'Spiel', cell: ({ s }) => s.timeline || '–' },
  { head: 'Minute', cls: 'num', cell: ({ s }) => first(s, 'SPIELMINUTE') || '–' },
  { head: 'Rolle', cell: ({ role }) => <span className={`role ${role === 'Tor' ? 't' : 'a'}`}>{role}</span> },
  { head: 'Mit', cell: ({ s, role }) => (role === 'Tor' ? labelsOf(s, isAssistGroup) : labelsOf(s, isScorerGroup)).map(playerName).join(', ') || '–' },
  { head: 'Technik / Assistart', cell: ({ s, role }) => (role === 'Tor' ? first(s, 'ABSCHLUSSTECHNIK') : first(s, 'ASSISTART')) },
  { head: 'Zone', cls: 'num', cell: ({ s, role }) => (role === 'Tor' ? first(s, 'ABSCHLUSSZONE') : first(s, 'ASSISTZONE')) },
  { head: 'Entstehung', cell: ({ s }) => first(s, 'SCHWIERIGKEITSGRAD') || '–' },
  { head: 'Notiz', cls: 'muted', cell: ({ s }) => s.notes },
];
const unit = (n: number, role?: string) => `${n} ${role === 'Assist' ? (n === 1 ? 'Assist' : 'Assists') : (n === 1 ? 'Tor' : 'Tore')}`;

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

  const picker = usePicker('szenen', p.label);
  const pk = (card: string, role: Role, groups: (g: string) => boolean, format: (l: string) => string = pretty,
    test?: (key: string) => (s: Scene) => boolean) => picker.pk(card, { role, groups, format, test });
  const rows: SceneRow[] = [...G.map((s) => ({ s, role: 'Tor' })), ...A.map((s) => ({ s, role: 'Assist' }))].sort((x, y) => x.s.key - y.s.key);
  const name = p.name || p.label;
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

      <div className="grid"><SceneList id="szenen" rows={rows} columns={COLUMNS} filter={picker.filter} onClear={picker.clear} clips={clips} unit={unit}
        clip={({ s, role }) => ({
          title: `${role} von ${name}${first(s, 'SPIELMINUTE') ? ` · ${first(s, 'SPIELMINUTE')}. Min.` : ''}`,
          sub: [s.timeline, role === 'Tor' ? first(s, 'ABSCHLUSSTECHNIK') : first(s, 'ASSISTART'), s.notes].filter(Boolean).join(' · '),
        })} /></div>
    </div>
  );
}

const cw = (c: { counts: Map<string, number>; without: number }) => ({ counts: c.counts, without: c.without });
