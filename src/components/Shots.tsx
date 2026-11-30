import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { countGroup, isScorerGroup, labelsOf, parsePlayer, pretty, techniqueDetail, techniquesOf, hasTechnique, type GoalType } from '../lib/players';
import { countBy, firstLabel, scenesOf } from '../lib/stats';
import Bars from './Bars';
import Pitch from './Pitch';
import Scenes, { usePicker, type Column, type SceneRow } from './SceneList';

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
      <div className="grid">
        <Pitch title="Abschlusszone" kind="abschluss" counts={zone.counts} without={zone.without}
          pick={pk('Abschlusszone', { groups: is('ABSCHLUSSZONE'), format: (z) => `Zone ${z}` })} />
        <Bars title="Strafraum" hint="Zone 1–10 im Strafraum, Zone 11 außerhalb" counts={box.counts} total={boxS.length} without={box.without} format={(l) => l}
          pick={pk('Strafraum', { format: (l) => l, test: (k) => (s) => boxOf(s) === k, noneTest: (s) => boxOf(s) === null })} />
        <Bars title="Fuß oder Kopf" counts={tech.counts} total={tech.total} without={tech.without}
          pick={pk('Fuß oder Kopf', { groups: is('ABSCHLUSSTECHNIK') })} />
        <Bars title="Technik im Detail" counts={techniqueDetail(techS)} total={techS.length} format={(l) => l}
          pick={pk('Technik', { format: (l) => l, test: hasTechnique })} />
        <Bars title="Kontakte vor dem Abschluss" order="natural" counts={contacts.counts} total={contacts.total} without={contacts.without}
          pick={pk('Kontakte', { groups: is('ABSCHLUSSKONTAKTE') })} />
        <Bars title="Gegnerdruck" hint="Druck auf den Schützen beim Abschluss" counts={press.counts} total={press.total} without={press.without}
          pick={pk('Gegnerdruck', { groups: is('GEGNERDRUCK') })} />
      </div>
    </div>
  );
}
