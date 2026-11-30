import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { countGroup, isAssistGroup, isScorerGroup, labelsOf, parsePlayer, partners, pretty, type GoalType } from '../lib/players';
import { countBy, firstLabel, scenesOf } from '../lib/stats';
import Bars, { NONE } from './Bars';
import Insights from './Insights';
import { insights, type Dim } from '../lib/insights';
import DuoNet, { duosOf, duoText } from './DuoNet';
import Pitch from './Pitch';
import Scenes, { usePicker, type Column, type PickOpts, type SceneRow } from './SceneList';

const is = (...names: string[]) => (g: string) => names.includes(g);
const first = (s: Scene, group: string) => labelsOf(s, is(group)).map(pretty).join(', ');
const playerName = (l: string) => { const p = parsePlayer(l); return p.number ? `#${p.number} ${p.name}` : p.name; };
const players = (ls: string[]) => ls.map(playerName).join(', ');

/** Seite der Assistzone laut Raster im Label-Window (Angriffsrichtung nach oben). */
const SIDE: Record<string, string> = { 1: 'Links', 6: 'Links', 9: 'Links', 5: 'Rechts', 8: 'Rechts', 11: 'Rechts' };
const sideOf = (s: Scene) => { const z = firstLabel(s, 'ASSISTZONE'); return z === null ? null : SIDE[z.trim()] ?? 'Zentral'; };

/** Bereich „Assists“: wo und wie die Tore vorbereitet wurden. */
export default function Assists({ scenes, side, clips }: { scenes: Scene[]; side: GoalType; clips: Map<string, VFile[]> }) {
  const picker = usePicker(side);
  const S = scenesOf(scenes, side);
  const word = side === 'tor' ? 'Tore' : 'Gegentore';
  const one = side === 'tor' ? 'Tor' : 'Gegentor';
  const n = S.length;
  if (!n) return <p className="empty">In diesem Paket sind keine {word} codiert.</p>;

  // Jede Card zählt die Szenen, die zu den Filtern der anderen Cards passen.
  const sub = (card: string) => picker.subset(S, card);
  const g = (card: string, name: string) => ({ ...countGroup(sub(card), is(name)), total: sub(card).length });
  const zone = g('Assistzone', 'ASSISTZONE'), art = g('Assistart', 'ASSISTART'), key = g('Key-Assist', 'KEYASSIST');
  const lrS = sub('Seite'), lr = countBy(lrS, sideOf);
  const givS = sub('Assistgeber'), givers = partners(givS, isAssistGroup);
  const pk = picker.pk;

  const F = S.filter((s) => picker.passes(s));
  const O: Record<string, PickOpts> = {
    Assistzone: { groups: is('ASSISTZONE'), format: (z) => `Zone ${z}` },
    Seite: { format: (l) => l, test: (k) => (s) => sideOf(s) === k, noneTest: (s) => sideOf(s) === null },
    Assistart: { groups: is('ASSISTART') },
    'Key-Assist': { groups: is('KEYASSIST') },
    Assistgeber: { groups: isAssistGroup, format: playerName },
    Duo: { format: duoText, test: (k) => (s) => duosOf(s).includes(k), noneTest: (s) => duosOf(s).length === 0 },
  };
  const lab = (g: string) => (s: Scene) => labelsOf(s, is(g));
  const dims: Dim[] = ([
    { family: 'zone', card: 'Assistzone', label: 'Assistzone', values: lab('ASSISTZONE'), format: (z: string) => `Zone ${z}`, compare: true },
    { family: 'zone', card: 'Seite', label: 'Vorlage von', values: (s: Scene) => { const x = sideOf(s); return x ? [x] : []; }, compare: true, gaps: false },
    { card: 'Assistart', label: 'Assistart', values: lab('ASSISTART'), format: pretty, compare: true },
    { card: 'Key-Assist', label: 'Key-Assist', values: lab('KEYASSIST'), format: pretty, compare: true },
    ...(side === 'tor' ? [
      { family: 'spieler', card: 'Assistgeber', label: 'Assistgeber', values: (s: Scene) => labelsOf(s, isAssistGroup), format: playerName, gaps: false },
      { family: 'spieler', card: 'Duo', label: 'Duo', values: duosOf, format: duoText, gaps: false },
    ] : []),
  ] as Dim[]).filter((d) => !picker.filters.some((f) => f.card === d.card));
  const otherSide = side === 'tor' ? 'gegentor' : 'tor';
  const ins = insights(F, dims, { one, many: word, dat: `${word}n` },
    { scenes: scenesOf(scenes, otherSide).filter((s) => picker.passes(s)), w: { one: '', many: otherSide === 'tor' ? 'Tore' : 'Gegentore', dat: '' } }, NONE);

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
  const rows: SceneRow[] = [...S].sort((a, b) => a.key - b.key).map((s) => ({ s }));

  return (
    <div>
      <Scenes title={`Assists ${word}`} picker={picker} rows={rows} columns={columns} clips={clips}
        unit={(k) => `${k} ${k === 1 ? one : word}`}
        clip={({ s }) => ({
          title: `${one}${side === 'tor' && players(labelsOf(s, isAssistGroup)) ? ` · Assist ${players(labelsOf(s, isAssistGroup))}` : ''}${firstLabel(s, 'SPIELMINUTE') ? ` · ${firstLabel(s, 'SPIELMINUTE')}. Min.` : ''}`,
          sub: [s.timeline, first(s, 'ASSISTART'), first(s, 'KEYASSIST'), first(s, 'ASSISTZONE') && `Zone ${first(s, 'ASSISTZONE')}`, s.notes].filter(Boolean).join(' · '),
        })} />
      <Insights items={ins} n={F.length} picker={picker} opts={O} />
    <div className="grid">
      <Pitch title="Assistzone" kind="assist" counts={zone.counts} without={zone.without}
        pick={pk('Assistzone', O['Assistzone'])} />
      <Bars title="Seite" hint="Aus Sicht der angreifenden Mannschaft, nach dem Zonenraster" counts={new Map(['Links', 'Zentral', 'Rechts'].filter((k) => lr.counts.has(k)).map((k) => [k, lr.counts.get(k)!]))} total={lrS.length} without={lr.without}
        format={(l) => l} order="given"
        pick={pk('Seite', O['Seite'])} />
      <Bars title="Assistart" counts={art.counts} total={art.total} without={art.without}
        pick={pk('Assistart', O['Assistart'])} />
      <Bars title="Key-Assist" hint="Aktion, die den Assist möglich gemacht hat" counts={key.counts} total={key.total} without={key.without}
        pick={pk('Key-Assist', O['Key-Assist'])} />
      {side === 'tor' && <DuoNet scenes={sub('Duo')} pick={pk('Duo', O.Duo)} />}
      {side === 'tor' && (
        <Bars title="Assistgeber" counts={givers} total={givS.length} format={playerName}
          without={givS.filter((s) => labelsOf(s, isAssistGroup).length === 0).length}
          pick={pk('Assistgeber', O['Assistgeber'])} />
      )}
    </div>
    </div>
  );
}
