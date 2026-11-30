import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { hasTechnique, countGroup, isAssistGroup, isScorerGroup, labelsOf, parsePlayer, partners, pretty, techniqueDetail, type Player } from '../lib/players';
import Bars, { NONE } from './Bars';
import Insights from './Insights';
import { insights, type Dim } from '../lib/insights';
import Pitch from './Pitch';
import { PlayerBadge } from './Players';
import Scenes, { PrintTable, usePicker, type Column, type PickOpts, type SceneRow } from './SceneList';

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

/** Druckt nur das Profil; im Druckdialog „Als PDF sichern“ wählen. Der Dateiname kommt aus dem Seitentitel. */
function savePdf(name: string) {
  const old = document.title;
  document.title = `Spielerprofil ${name}`;
  // Nur das Profil drucken, nicht die anderen Bereiche der Seite
  document.body.classList.add('print-profile');
  const restore = () => { document.title = old; document.body.classList.remove('print-profile'); window.removeEventListener('afterprint', restore); };
  window.addEventListener('afterprint', restore);
  window.print();
  setTimeout(restore, 1000);
}

export default function PlayerDetail({ player: p, clips, onBack }: { player: Player; clips: Map<string, VFile[]>; onBack: () => void }) {
  const G = p.goals, A = p.assists;
  const picker = usePicker(p.label);
  // Jede Card zählt die Tore/Assists, die zu den Filtern der anderen Cards passen.
  const subG = (card: string) => picker.subset(G, card, 'Tor');
  const subA = (card: string) => picker.subset(A, card, 'Assist');
  const g = (card: string, name: string) => ({ ...countGroup(subG(card), is(name)), total: subG(card).length });
  const a = (card: string, name: string) => ({ ...countGroup(subA(card), is(name)), total: subA(card).length });
  const pk = (card: string, role: Role, groups: (g: string) => boolean, format: (l: string) => string = pretty,
    test?: (key: string) => (s: Scene) => boolean) => picker.pk(card, { role, groups, format, test });
  const rows: SceneRow[] = [...G.map((s) => ({ s, role: 'Tor' })), ...A.map((s) => ({ s, role: 'Assist' }))].sort((x, y) => x.s.key - y.s.key);
  const name = p.name || p.label;
  const tech = g('Fuß oder Kopf', 'ABSCHLUSSTECHNIK'), zoneG = g('Abschlusszone', 'ABSCHLUSSZONE');
  const kont = g('Kontakte', 'ABSCHLUSSKONTAKTE'), druck = g('Gegnerdruck', 'GEGNERDRUCK'), ent = g('Entstehung', 'SCHWIERIGKEITSGRAD');
  const techS = subG('Technik'), vorS = subG('Vorbereitet von');
  const art = a('Assistart', 'ASSISTART'), key = a('Key-Assist', 'KEYASSIST'), zoneA = a('Assistzone', 'ASSISTZONE'), fuerS = subA('Vorlagen für');

  // Auffälligkeiten zu den Toren des Spielers
  const O: Record<string, PickOpts> = {
    'Fuß oder Kopf': { role: 'Tor', groups: is('ABSCHLUSSTECHNIK') },
    Technik: { role: 'Tor', format: (l) => l, test: hasTechnique },
    Abschlusszone: { role: 'Tor', groups: is('ABSCHLUSSZONE'), format: (z) => `Zone ${z}` },
    Kontakte: { role: 'Tor', groups: is('ABSCHLUSSKONTAKTE') },
    Gegnerdruck: { role: 'Tor', groups: is('GEGNERDRUCK') },
    Entstehung: { role: 'Tor', groups: is('SCHWIERIGKEITSGRAD') },
    'Vorbereitet von': { role: 'Tor', groups: isAssistGroup, format: playerName },
  };
  const lab = (gr: string) => (s: Scene) => labelsOf(s, is(gr));
  const dims: Dim[] = ([
    { family: 'fuss', card: 'Fuß oder Kopf', label: 'Abschluss mit', values: lab('ABSCHLUSSTECHNIK'), format: pretty },
    { family: 'fuss', card: 'Technik', label: 'Technik', values: (s: Scene) => techniqueDetail([s]).size ? [...techniqueDetail([s]).keys()] : [], gaps: false },
    { card: 'Abschlusszone', label: 'Abschlusszone', values: lab('ABSCHLUSSZONE'), format: (z: string) => `Zone ${z}` },
    { card: 'Kontakte', label: 'Kontakte vor dem Abschluss', values: lab('ABSCHLUSSKONTAKTE') },
    { card: 'Gegnerdruck', label: 'Gegnerdruck', values: lab('GEGNERDRUCK'), format: pretty },
    { card: 'Entstehung', label: 'Entstehung', values: lab('SCHWIERIGKEITSGRAD'), format: pretty },
    { card: 'Vorbereitet von', label: 'Vorbereitet von', values: (s: Scene) => labelsOf(s, isAssistGroup), format: playerName, gaps: false },
  ] as Dim[]).filter((d) => !picker.filters.some((f) => f.card === d.card));
  const FG = G.filter((s) => picker.passes(s, 'Tor'));
  const ins = insights(FG, dims, { one: 'Tor', many: 'Tore', dat: 'Toren' }, undefined, NONE);

  return (
    <div className="profile">
      <div className="dbar noprint">
        <button type="button" className="back" onClick={onBack}>← Alle Spieler</button>
        <div className="dbtns">
          <button type="button" className="btn y" onClick={() => savePdf(name)}>Als PDF speichern</button>
          <button type="button" className="btn x" onClick={onBack} aria-label="Profil schließen" title="Profil schließen">✕</button>
        </div>
      </div>
      <div className="phead">
        <PlayerBadge p={p} big />
        <div>
          <h2>{name}</h2>
          <p className="lead">Label in SportsCode: „{p.label}“</p>
        </div>
        <div className="pstats big">
          <span><b>{G.length}</b>Tore</span>
          <span><b>{A.length}</b>Assists</span>
          <span className="sp"><b>{G.length + A.length}</b>Scorer</span>
        </div>
      </div>

      <Scenes title={name} picker={picker} rows={rows} columns={COLUMNS} clips={clips} unit={(k) => `${k} ${k === 1 ? 'Szene' : 'Szenen'}`}
        clip={({ s, role }) => ({
          title: `${role} von ${name}${first(s, 'SPIELMINUTE') ? ` · ${first(s, 'SPIELMINUTE')}. Min.` : ''}`,
          sub: [s.timeline, role === 'Tor' ? first(s, 'ABSCHLUSSTECHNIK') : first(s, 'ASSISTART'), s.notes].filter(Boolean).join(' · '),
        })} />

      {G.length > 0 && <Insights items={ins} n={FG.length} picker={picker} opts={O} />}

      {G.length > 0 && (
        <>
          <h3 className="sec">Tore <span>{G.length}</span></h3>
          <div className="grid">
            <Bars title="Fuß oder Kopf" counts={tech.counts} total={tech.total} without={tech.without} pick={pk('Fuß oder Kopf', 'Tor', is('ABSCHLUSSTECHNIK'))} />
            <Bars title="Technik im Detail" counts={techniqueDetail(techS)} total={techS.length} pick={pk('Technik', 'Tor', is('LINKERFUSS', 'RECHTERFUSS'), (l) => l, hasTechnique)} />
            <Pitch title="Abschlusszone" kind="abschluss" counts={zoneG.counts} without={zoneG.without} pick={pk('Abschlusszone', 'Tor', is('ABSCHLUSSZONE'), (z) => `Zone ${z}`)} />
            <Bars title="Kontakte vor dem Abschluss" order="natural" counts={kont.counts} without={kont.without} total={kont.total} pick={pk('Kontakte', 'Tor', is('ABSCHLUSSKONTAKTE'))} />
            <Bars title="Gegnerdruck" counts={druck.counts} without={druck.without} total={druck.total} pick={pk('Gegnerdruck', 'Tor', is('GEGNERDRUCK'))} />
            <Bars title="Entstehung" hint="Schwierigkeitsgrad, Mehrfachnennung möglich" counts={ent.counts} without={ent.without} total={ent.total} pick={pk('Entstehung', 'Tor', is('SCHWIERIGKEITSGRAD'))} />
            <Bars title="Vorbereitet von" counts={partners(vorS, isAssistGroup)} total={vorS.length} format={playerName}
              without={vorS.filter((s) => labelsOf(s, isAssistGroup).length === 0).length} pick={pk('Vorbereitet von', 'Tor', isAssistGroup, playerName)} />
          </div>
        </>
      )}

      {A.length > 0 && (
        <>
          <h3 className="sec">Assists <span>{A.length}</span></h3>
          <div className="grid">
            <Bars title="Assistart" counts={art.counts} without={art.without} total={art.total} pick={pk('Assistart', 'Assist', is('ASSISTART'))} />
            <Bars title="Key-Assist" hint="Aktion, die den Assist möglich gemacht hat" counts={key.counts} without={key.without} total={key.total} pick={pk('Key-Assist', 'Assist', is('KEYASSIST'))} />
            <Pitch title="Assistzone" kind="assist" counts={zoneA.counts} without={zoneA.without} pick={pk('Assistzone', 'Assist', is('ASSISTZONE'), (z) => `Zone ${z}`)} />
            <Bars title="Vorlagen für" counts={partners(fuerS, isScorerGroup)} total={fuerS.length} format={playerName} pick={pk('Vorlagen für', 'Assist', isScorerGroup, playerName)} />
          </div>
        </>
      )}

      <div className="grid"><PrintTable picker={picker} rows={rows} columns={COLUMNS} /></div>
    </div>
  );
}
