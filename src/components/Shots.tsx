import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { isScorerGroup, labelsOf, parsePlayer, pretty, techniquesOf, type GoalType } from '../lib/players';
import { firstLabel } from '../lib/stats';
import Analysis, { type CardDef, type Compare } from './Analysis';
import type { Column, SceneRow } from './SceneList';

const is = (...names: string[]) => (g: string) => names.includes(g);
const lab = (g: string) => (s: Scene) => labelsOf(s, is(g));
const first = (s: Scene, group: string) => labelsOf(s, is(group)).map(pretty).join(', ');
const players = (ls: string[]) => ls.map((l) => { const p = parsePlayer(l); return p.number ? `#${p.number} ${p.name}` : p.name; }).join(', ');
/** Zone 11 liegt laut Label-Window außerhalb des Strafraums, alle anderen innerhalb. */
const boxOf = (s: Scene) => { const z = firstLabel(s, 'ABSCHLUSSZONE'); return z === null ? null : z.trim() === '11' ? 'Außerhalb des Strafraums' : 'Im Strafraum'; };

const CARDS: CardDef[] = [
  { card: 'Abschlusszone', title: 'Abschlusszone', pitch: 'abschluss', values: lab('ABSCHLUSSZONE'), format: (z) => `Zone ${z}`, dim: { family: 'zone' } },
  { card: 'Strafraum', title: 'Strafraum', hint: 'Zone 1–10 im Strafraum, Zone 11 außerhalb', values: (s) => { const b = boxOf(s); return b ? [b] : []; }, format: (l) => l, dim: { label: 'Abschluss', family: 'zone', gaps: false } },
  { card: 'Fuß oder Kopf', title: 'Fuß oder Kopf', values: lab('ABSCHLUSSTECHNIK'), dim: { label: 'Abschluss mit', family: 'fuss' } },
  { card: 'Technik', title: 'Technik im Detail', values: techniquesOf, format: (l) => l, dim: { label: 'Technik', family: 'fuss', gaps: false } },
  { card: 'Kontakte', title: 'Kontakte vor dem Abschluss', values: lab('ABSCHLUSSKONTAKTE'), order: 'natural' },
  { card: 'Gegnerdruck', title: 'Gegnerdruck', hint: 'Druck auf den Schützen beim Abschluss', values: lab('GEGNERDRUCK') },
];

/** Bereich „Abschlüsse“: wie, wo und unter welchen Bedingungen abgeschlossen wurde. */
export default function Shots({ scenes, side, clips, cmp, nameA }: { scenes: Scene[]; side: GoalType; clips: Map<string, VFile[]>; cmp: Compare | null; nameA: string }) {
  const one = side === 'tor' ? 'Tor' : 'Gegentor';
  const columns: Column[] = [
    { head: 'Spiel', cell: ({ s }) => s.timeline || '–' },
    { head: 'Minute', cls: 'num', cell: ({ s }) => first(s, 'SPIELMINUTE') || '–' },
    ...(side === 'tor' ? [{ head: 'Torschütze', cell: ({ s }: SceneRow) => players(labelsOf(s, isScorerGroup)) || '–' }] : []),
    { head: 'Fuß / Kopf', cell: ({ s }) => first(s, 'ABSCHLUSSTECHNIK') || '–' },
    { head: 'Technik', cell: ({ s }) => techniquesOf(s).map((t) => t.split(' · ')[1]).join(', ') || '–' },
    { head: 'Zone', cls: 'num', cell: ({ s }) => first(s, 'ABSCHLUSSZONE') || '–' },
    { head: 'Kontakte', cls: 'num', cell: ({ s }) => first(s, 'ABSCHLUSSKONTAKTE') || '–' },
    { head: 'Gegnerdruck', cell: ({ s }) => first(s, 'GEGNERDRUCK') || '–' },
    { head: 'Notiz', cls: 'muted', cell: ({ s }) => s.notes },
  ];
  return (
    <Analysis title="Abschlüsse" scenes={scenes} side={side} clips={clips} cmp={cmp} nameA={nameA} cards={CARDS} columns={columns}
      clip={({ s }) => ({
        title: `${one}${side === 'tor' && players(labelsOf(s, isScorerGroup)) ? ` von ${players(labelsOf(s, isScorerGroup))}` : ''}${firstLabel(s, 'SPIELMINUTE') ? ` · ${firstLabel(s, 'SPIELMINUTE')}. Min.` : ''}`,
        sub: [s.timeline, ...techniquesOf(s), first(s, 'ABSCHLUSSZONE') && `Zone ${first(s, 'ABSCHLUSSZONE')}`, s.notes].filter(Boolean).join(' · '),
      })} />
  );
}
