import type { Scene } from '../lib/sportscode';
import { isAssistGroup, isScorerGroup, labelsOf, parsePlayer, pretty, type GoalType } from '../lib/players';
import { countBy, firstLabel, minuteBucket, PHASE_MAIN, phaseOf, PHASES } from '../lib/stats';
import Analysis, { type CardDef, type Compare } from './Analysis';
import type { VFile } from '../lib/load';
import type { Column, SceneRow } from './SceneList';

const sec = (l: string) => `${l.replace('-', '–')} Sek.`;
const third = (l: string) => ({ 1: '1 · eigenes Drittel', 2: '2 · Mittleres Drittel', 3: '3 · Gegnerisches Drittel' }[l] ?? `Drittel ${l}`);
const players = (ls: string[]) => ls.map((l) => { const p = parsePlayer(l); return p.number ? `#${p.number} ${p.name}` : p.name; }).join(', ');
const lab = (s: Scene, group: string) => { const l = firstLabel(s, group); return l ? pretty(l) : '–'; };
const minuteOf = (s: Scene) => { const l = firstLabel(s, 'SPIELMINUTE'); return l ? minuteBucket(l) : null; };
const subPhaseOf = (s: Scene) => { const p = phaseOf(s); return p ? labelsOf(s, (g) => g === PHASE_MAIN[p]).map(pretty).join(', ') : ''; };
const is = (name: string) => (g: string) => g === name;
const one1 = (v: string | null) => (v === null ? [] : [v]);

const CARDS: CardDef[] = [
  { card: 'Phase', title: 'Aus welcher Phase', values: (s) => one1(phaseOf(s)), format: (l) => l, order: 'given', keys: PHASES, dim: { label: 'Phase', family: 'phase' } },
  ...PHASES.map((p): CardDef => ({
    card: p, title: p, hint: 'Unterphase', only: (s) => phaseOf(s) === p, values: (s) => labelsOf(s, is(PHASE_MAIN[p])),
    dim: { family: 'phase', gaps: false },
  })),
  { card: 'Ballbesitzzeit', title: 'Ballbesitzzeit', hint: 'Dauer des Ballbesitzes bis zum Abschluss', values: (s) => one1(firstLabel(s, 'BALLBESITZZEIT')), format: sec, order: 'natural' },
  { card: 'Start Ballbesitz', title: 'Start des Ballbesitzes', hint: 'Drittel, in dem der Ballbesitz beginnt', values: (s) => one1(firstLabel(s, 'STARTBB')), format: third, order: 'natural' },
  { card: 'Spielminute', title: 'Spielminute', values: (s) => one1(minuteOf(s)), format: (l) => `${l} Min.`, order: 'natural', dim: { gaps: false } },
  { card: 'Spiel', title: 'Nach Spiel', values: (s) => (s.timeline ? [s.timeline] : []), format: (l) => l, dim: false },
];

export default function Overview({ scenes, side, clips, cmp, nameA }: { scenes: Scene[]; side: GoalType; clips: Map<string, VFile[]>; cmp: Compare | null; nameA: string }) {
  const one = side === 'tor' ? 'Tor' : 'Gegentor';
  // Unterphase-Cards nur zeigen, wenn die Phase vorkommt
  const used = new Set([...scenes, ...(cmp?.scenes ?? [])].map(phaseOf));
  const cards = CARDS.filter((c) => !(PHASES as string[]).includes(c.card) || used.has(c.card as never));
  const columns: Column[] = [
    { head: 'Spiel', cell: ({ s }) => s.timeline || '–' },
    { head: 'Minute', cls: 'num', cell: ({ s }) => lab(s, 'SPIELMINUTE') },
    ...(side === 'tor' ? [
      { head: 'Torschütze', cell: ({ s }: SceneRow) => players(labelsOf(s, isScorerGroup)) || '–' },
      { head: 'Assist', cell: ({ s }: SceneRow) => players(labelsOf(s, isAssistGroup)) || '–' },
    ] : []),
    { head: 'Phase', cell: ({ s }) => phaseOf(s) ?? '–' },
    { head: 'Unterphase', cell: ({ s }) => subPhaseOf(s) || '–' },
    { head: 'Ballbesitzzeit', cls: 'num', cell: ({ s }) => { const l = firstLabel(s, 'BALLBESITZZEIT'); return l ? sec(l) : '–'; } },
    { head: 'Start BB', cls: 'num', cell: ({ s }) => lab(s, 'STARTBB') },
    { head: 'Notiz', cls: 'muted', cell: ({ s }) => s.notes },
  ];
  return (
    <Analysis title="Übersicht" scenes={scenes} side={side} clips={clips} cmp={cmp} nameA={nameA} cards={cards} columns={columns}
      clip={({ s }) => ({
        title: `${one}${side === 'tor' && players(labelsOf(s, isScorerGroup)) ? ` von ${players(labelsOf(s, isScorerGroup))}` : ''}${firstLabel(s, 'SPIELMINUTE') ? ` · ${firstLabel(s, 'SPIELMINUTE')}. Min.` : ''}`,
        sub: [s.timeline, phaseOf(s), subPhaseOf(s), s.notes].filter(Boolean).join(' · '),
      })}
      facts={(F) => {
        const top = [...countBy(F, phaseOf).counts].sort((a, b) => b[1] - a[1])[0];
        return top && <div className="fact"><div className="l">Häufigste Phase</div><div className="v s">{top[0]} · {top[1]} von {F.length}</div></div>;
      }} />
  );
}
