import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { isAssistGroup, isScorerGroup, labelsOf, norm, parsePlayer, pretty, type GoalType } from '../lib/players';
import { firstLabel } from '../lib/stats';
import Analysis, { type CardDef, type Compare } from './Analysis';
import DuoNet, { duosOf, duoText } from './DuoNet';
import type { Column, SceneRow } from './SceneList';

const is = (...names: string[]) => (g: string) => names.includes(g);
const lab = (g: string) => (s: Scene) => labelsOf(s, is(g));
const first = (s: Scene, group: string) => labelsOf(s, is(group)).map(pretty).join(', ');
const playerName = (l: string) => { const p = parsePlayer(l); return p.number ? `#${p.number} ${p.name}` : p.name; };
const players = (ls: string[]) => ls.map(playerName).join(', ');

/** Seite der Assistzone laut Raster im Label-Window (Angriffsrichtung nach oben). */
const SIDE: Record<string, string> = { 1: 'Links', 6: 'Links', 9: 'Links', 5: 'Rechts', 8: 'Rechts', 11: 'Rechts' };
const sideOf = (s: Scene) => { const z = firstLabel(s, 'ASSISTZONE'); return z === null ? null : SIDE[z.trim()] ?? 'Zentral'; };

const CARDS: CardDef[] = [
  { card: 'Assistzone', title: 'Assistzone', pitch: 'assist', values: lab('ASSISTZONE'), format: (z) => `Zone ${z}`, dim: { family: 'zone' } },
  { card: 'Seite', title: 'Seite', hint: 'Aus Sicht der angreifenden Mannschaft, nach dem Zonenraster', values: (s) => { const x = sideOf(s); return x ? [x] : []; },
    format: (l) => l, order: 'given', keys: ['Links', 'Zentral', 'Rechts'], dim: { label: 'Vorlage von', family: 'zone', gaps: false } },
  { card: 'Assistart', title: 'Assistart', values: lab('ASSISTART') },
  { card: 'Key-Assist', title: 'Key-Assist', hint: 'Aktion, die den Assist möglich gemacht hat', values: lab('KEYASSIST') },
];
const NOT_PLAYER = (l: string) => norm(l) === 'EIGENTOR';
/** Nur bei Toren: Spieler des eigenen Kaders. */
const TOR_CARDS: CardDef[] = [
  { card: 'Assistgeber', title: 'Assistgeber', values: (s) => labelsOf(s, isAssistGroup).filter((l) => !NOT_PLAYER(l)), format: playerName, dim: { family: 'spieler', gaps: false, compare: false } },
  { card: 'Duo', title: 'Duo', values: duosOf, format: duoText, hidden: true, dim: { family: 'spieler', gaps: false, compare: false } },
];

/** Bereich „Assists“: wo und wie die Tore vorbereitet wurden. */
export default function Assists({ scenes, side, clips, cmp, nameA }: { scenes: Scene[]; side: GoalType; clips: Map<string, VFile[]>; cmp: Compare | null; nameA: string }) {
  const one = side === 'tor' ? 'Tor' : 'Gegentor';
  const columns: Column[] = [
    { head: 'Spiel', cell: ({ s }) => s.timeline || '–' },
    { head: 'Minute', cls: 'num', cell: ({ s }) => first(s, 'SPIELMINUTE') || '–' },
    ...(side === 'tor' ? [
      { head: 'Assist', cell: ({ s }: SceneRow) => players(labelsOf(s, isAssistGroup)) || '–' },
      { head: 'Torschütze', cell: ({ s }: SceneRow) => players(labelsOf(s, isScorerGroup)) || '–' },
    ] : []),
    { head: 'Assistart', cell: ({ s }) => first(s, 'ASSISTART') || '–' },
    { head: 'Key-Assist', cell: ({ s }) => first(s, 'KEYASSIST') || '–' },
    { head: 'Zone', cls: 'num', cell: ({ s }) => first(s, 'ASSISTZONE') || '–' },
    { head: 'Seite', cell: ({ s }) => sideOf(s) ?? '–' },
    { head: 'Notiz', cls: 'muted', cell: ({ s }) => s.notes },
  ];
  // Spieler sind zwischen den Paketen verschieden: Assistgeber nur ohne Vergleich als Card, Duo-Netze nebeneinander
  const cards = side === 'tor' ? [...CARDS, ...TOR_CARDS.map((c) => (cmp && c.card === 'Assistgeber' ? { ...c, hidden: true } : c))] : CARDS;
  return (
    <Analysis title="Assists" scenes={scenes} side={side} clips={clips} cmp={cmp} nameA={nameA} cards={cards} columns={columns}
      clip={({ s }) => ({
        title: `${one}${side === 'tor' && players(labelsOf(s, isAssistGroup)) ? ` · Assist ${players(labelsOf(s, isAssistGroup))}` : ''}${firstLabel(s, 'SPIELMINUTE') ? ` · ${firstLabel(s, 'SPIELMINUTE')}. Min.` : ''}`,
        sub: [s.timeline, first(s, 'ASSISTART'), first(s, 'KEYASSIST'), first(s, 'ASSISTZONE') && `Zone ${first(s, 'ASSISTZONE')}`, s.notes].filter(Boolean).join(' · '),
      })}
      extra={side === 'tor' ? ({ picker, sub, subB, opts }) => {
        const pick = picker.pk('Duo', opts.Duo);
        return cmp && subB ? (
          <div className="duopair">
            <DuoNet scenes={sub('Duo')} pick={pick} title={`Spielerduos · ${nameA}`} />
            <DuoNet scenes={subB('Duo')} pick={pick} title={`Spielerduos · ${cmp.name}`} />
          </div>
        ) : <DuoNet scenes={sub('Duo')} pick={pick} />;
      } : undefined} />
  );
}
