import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { countGroup, isScorerGroup, labelsOf, parsePlayer, pretty, techniqueDetail, techniquesOf, hasTechnique, type GoalType } from '../lib/players';
import { countBy, firstLabel, scenesOf } from '../lib/stats';
import Bars from './Bars';
import Pitch from './Pitch';
import SceneList, { usePicker, type Column, type SceneRow } from './SceneList';

const is = (...names: string[]) => (g: string) => names.includes(g);
const first = (s: Scene, group: string) => labelsOf(s, is(group)).map(pretty).join(', ');
const players = (ls: string[]) => ls.map((l) => { const p = parsePlayer(l); return p.number ? `#${p.number} ${p.name}` : p.name; }).join(', ');
/** Zone 11 liegt laut Label-Window außerhalb des Strafraums, alle anderen innerhalb. */
const boxOf = (s: Scene) => { const z = firstLabel(s, 'ABSCHLUSSZONE'); return z === null ? null : z.trim() === '11' ? 'Außerhalb des Strafraums' : 'Im Strafraum'; };

/** Bereich „Abschlüsse“: wie, wo und unter welchen Bedingungen abgeschlossen wurde. */
export default function Shots({ scenes, side, clips }: { scenes: Scene[]; side: GoalType; clips: Map<string, VFile[]> }) {
  const picker = usePicker('ab-szenen', side);
  const S = scenesOf(scenes, side);
  const word = side === 'tor' ? 'Tore' : 'Gegentore';
  const one = side === 'tor' ? 'Tor' : 'Gegentor';
  const n = S.length;
  if (!n) return <p className="empty">In diesem Paket sind keine {word} codiert.</p>;

  const g = (name: string) => countGroup(S, is(name));
  const tech = g('ABSCHLUSSTECHNIK'), zone = g('ABSCHLUSSZONE'), contacts = g('ABSCHLUSSKONTAKTE'), press = g('GEGNERDRUCK');
  const box = countBy(S, boxOf);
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
      <div className="grid">
        <Pitch title="Abschlusszone" kind="abschluss" counts={zone.counts} without={zone.without}
          pick={pk('Abschlusszone', { groups: is('ABSCHLUSSZONE'), format: (z) => `Zone ${z}` })} />
        <Bars title="Strafraum" hint="Zone 1–10 im Strafraum, Zone 11 außerhalb" counts={box.counts} total={n} without={box.without} format={(l) => l}
          pick={pk('Strafraum', { format: (l) => l, test: (k) => (s) => boxOf(s) === k, noneTest: (s) => boxOf(s) === null })} />
        <Bars title="Fuß oder Kopf" counts={tech.counts} total={n} without={tech.without}
          pick={pk('Fuß oder Kopf', { groups: is('ABSCHLUSSTECHNIK') })} />
        <Bars title="Technik im Detail" counts={techniqueDetail(S)} total={n} format={(l) => l}
          pick={pk('Technik', { format: (l) => l, test: hasTechnique })} />
        <Bars title="Kontakte vor dem Abschluss" order="natural" counts={contacts.counts} total={n} without={contacts.without}
          pick={pk('Kontakte', { groups: is('ABSCHLUSSKONTAKTE') })} />
        <Bars title="Gegnerdruck" hint="Druck auf den Schützen beim Abschluss" counts={press.counts} total={n} without={press.without}
          pick={pk('Gegnerdruck', { groups: is('GEGNERDRUCK') })} />
        <SceneList id="ab-szenen" rows={rows} columns={columns} filter={picker.filter} onClear={picker.clear} clips={clips}
          unit={(k) => `${k} ${k === 1 ? one : word}`}
          clip={({ s }) => ({
            title: `${one}${side === 'tor' && players(labelsOf(s, isScorerGroup)) ? ` von ${players(labelsOf(s, isScorerGroup))}` : ''}${firstLabel(s, 'SPIELMINUTE') ? ` · ${firstLabel(s, 'SPIELMINUTE')}. Min.` : ''}`,
            sub: [s.timeline, ...techniquesOf(s), first(s, 'ABSCHLUSSZONE') && `Zone ${first(s, 'ABSCHLUSSZONE')}`, s.notes].filter(Boolean).join(' · '),
          })} />
      </div>
    </div>
  );
}
