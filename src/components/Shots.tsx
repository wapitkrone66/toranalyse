import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { countGroup, isScorerGroup, labelsOf, parsePlayer, pretty, techniqueDetail, techniquesOf, hasTechnique, type GoalType } from '../lib/players';
import { countBy, firstLabel, scenesOf } from '../lib/stats';
import Bars, { NONE } from './Bars';
import Insights from './Insights';
import { insights, type Dim } from '../lib/insights';
import Pitch from './Pitch';
import Scenes, { usePicker, type Column, type PickOpts, type SceneRow } from './SceneList';

const is = (...names: string[]) => (g: string) => names.includes(g);
const first = (s: Scene, group: string) => labelsOf(s, is(group)).map(pretty).join(', ');
const players = (ls: string[]) => ls.map((l) => { const p = parsePlayer(l); return p.number ? `#${p.number} ${p.name}` : p.name; }).join(', ');
/** Zone 11 liegt laut Label-Window außerhalb des Strafraums, alle anderen innerhalb. */
const boxOf = (s: Scene) => { const z = firstLabel(s, 'ABSCHLUSSZONE'); return z === null ? null : z.trim() === '11' ? 'Außerhalb des Strafraums' : 'Im Strafraum'; };

/** Bereich „Abschlüsse“: wie, wo und unter welchen Bedingungen abgeschlossen wurde. */
export default function Shots({ scenes, side, clips }: { scenes: Scene[]; side: GoalType; clips: Map<string, VFile[]> }) {
  const picker = usePicker(side);
  const S = scenesOf(scenes, side);
  const word = side === 'tor' ? 'Tore' : 'Gegentore';
  const one = side === 'tor' ? 'Tor' : 'Gegentor';
  const n = S.length;
  if (!n) return <p className="empty">In diesem Paket sind keine {word} codiert.</p>;

  // Jede Card zählt die Szenen, die zu den Filtern der anderen Cards passen.
  const sub = (card: string) => picker.subset(S, card);
  const g = (card: string, name: string) => ({ ...countGroup(sub(card), is(name)), total: sub(card).length });
  const tech = g('Fuß oder Kopf', 'ABSCHLUSSTECHNIK'), zone = g('Abschlusszone', 'ABSCHLUSSZONE');
  const contacts = g('Kontakte', 'ABSCHLUSSKONTAKTE'), press = g('Gegnerdruck', 'GEGNERDRUCK');
  const boxS = sub('Strafraum'), box = countBy(boxS, boxOf);
  const techS = sub('Technik');
  const pk = picker.pk;

  const F = S.filter((s) => picker.passes(s));
  const O: Record<string, PickOpts> = {
    Abschlusszone: { groups: is('ABSCHLUSSZONE'), format: (z) => `Zone ${z}` },
    Strafraum: { format: (l) => l, test: (k) => (s) => boxOf(s) === k, noneTest: (s) => boxOf(s) === null },
    'Fuß oder Kopf': { groups: is('ABSCHLUSSTECHNIK') },
    Technik: { format: (l) => l, test: hasTechnique },
    Kontakte: { groups: is('ABSCHLUSSKONTAKTE') },
    Gegnerdruck: { groups: is('GEGNERDRUCK') },
  };
  const lab = (g: string) => (s: Scene) => labelsOf(s, is(g));
  const dims: Dim[] = ([
    { family: 'zone', card: 'Abschlusszone', label: 'Abschlusszone', values: lab('ABSCHLUSSZONE'), format: (z: string) => `Zone ${z}`, compare: true },
    { family: 'zone', card: 'Strafraum', label: 'Abschluss', values: (s: Scene) => { const b = boxOf(s); return b ? [b] : []; }, compare: true, gaps: false },
    { family: 'fuss', card: 'Fuß oder Kopf', label: 'Abschluss mit', values: lab('ABSCHLUSSTECHNIK'), format: pretty, compare: true },
    { family: 'fuss', card: 'Technik', label: 'Technik', values: techniquesOf, compare: true, gaps: false },
    { card: 'Kontakte', label: 'Kontakte vor dem Abschluss', values: lab('ABSCHLUSSKONTAKTE'), compare: true },
    { card: 'Gegnerdruck', label: 'Gegnerdruck', values: lab('GEGNERDRUCK'), format: pretty, compare: true },
  ] as Dim[]).filter((d) => !picker.filters.some((f) => f.card === d.card));
  const otherSide = side === 'tor' ? 'gegentor' : 'tor';
  const ins = insights(F, dims, { one, many: word, dat: `${word}n` },
    { scenes: scenesOf(scenes, otherSide).filter((s) => picker.passes(s)), w: { one: '', many: otherSide === 'tor' ? 'Tore' : 'Gegentore', dat: '' } }, NONE);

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
  const rows: SceneRow[] = [...S].sort((a, b) => a.key - b.key).map((s) => ({ s }));

  return (
    <div>
      <Scenes title={`Abschlüsse ${word}`} picker={picker} rows={rows} columns={columns} clips={clips}
        unit={(k) => `${k} ${k === 1 ? one : word}`}
        clip={({ s }) => ({
          title: `${one}${side === 'tor' && players(labelsOf(s, isScorerGroup)) ? ` von ${players(labelsOf(s, isScorerGroup))}` : ''}${firstLabel(s, 'SPIELMINUTE') ? ` · ${firstLabel(s, 'SPIELMINUTE')}. Min.` : ''}`,
          sub: [s.timeline, ...techniquesOf(s), first(s, 'ABSCHLUSSZONE') && `Zone ${first(s, 'ABSCHLUSSZONE')}`, s.notes].filter(Boolean).join(' · '),
        })} />
      <Insights items={ins} n={F.length} picker={picker} opts={O} />
      <div className="grid">
        <Pitch title="Abschlusszone" kind="abschluss" counts={zone.counts} without={zone.without}
          pick={pk('Abschlusszone', O['Abschlusszone'])} />
        <Bars title="Strafraum" hint="Zone 1–10 im Strafraum, Zone 11 außerhalb" counts={box.counts} total={boxS.length} without={box.without} format={(l) => l}
          pick={pk('Strafraum', O['Strafraum'])} />
        <Bars title="Fuß oder Kopf" counts={tech.counts} total={tech.total} without={tech.without}
          pick={pk('Fuß oder Kopf', O['Fuß oder Kopf'])} />
        <Bars title="Technik im Detail" counts={techniqueDetail(techS)} total={techS.length} format={(l) => l}
          pick={pk('Technik', O['Technik'])} />
        <Bars title="Kontakte vor dem Abschluss" order="natural" counts={contacts.counts} total={contacts.total} without={contacts.without}
          pick={pk('Kontakte', O['Kontakte'])} />
        <Bars title="Gegnerdruck" hint="Druck auf den Schützen beim Abschluss" counts={press.counts} total={press.total} without={press.without}
          pick={pk('Gegnerdruck', O['Gegnerdruck'])} />
      </div>
    </div>
  );
}
