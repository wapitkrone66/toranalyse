import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { isAssistGroup, isScorerGroup, labelsOf, parsePlayer, pretty, type GoalType } from '../lib/players';
import { countBy, firstLabel, minuteBucket, PHASE_MAIN, phaseOf, PHASES, scenesOf, subPhases } from '../lib/stats';
import Bars from './Bars';
import SceneList, { usePicker, type Column, type SceneRow } from './SceneList';

const sec = (l: string) => `${l.replace('-', '–')} Sek.`;
const third = (l: string) => ({ 1: '1 · eigenes Drittel', 2: '2 · Mittleres Drittel', 3: '3 · Gegnerisches Drittel' }[l] ?? `Drittel ${l}`);
const players = (ls: string[]) => ls.map((l) => { const p = parsePlayer(l); return p.number ? `#${p.number} ${p.name}` : p.name; }).join(', ');
const lab = (s: Scene, group: string) => { const l = firstLabel(s, group); return l ? pretty(l) : '–'; };
const minuteOf = (s: Scene) => { const l = firstLabel(s, 'SPIELMINUTE'); return l ? minuteBucket(l) : null; };
const subPhaseOf = (s: Scene) => { const p = phaseOf(s); return p ? labelsOf(s, (g) => g === PHASE_MAIN[p]).map(pretty).join(', ') : ''; };

export default function Overview({ scenes, side, clips }: { scenes: Scene[]; side: GoalType; clips: Map<string, VFile[]> }) {
  const picker = usePicker('ov-szenen', side);
  const S = scenesOf(scenes, side);
  const word = side === 'tor' ? 'Tore' : 'Gegentore';
  const one = side === 'tor' ? 'Tor' : 'Gegentor';
  const n = S.length;
  if (!n) return <p className="empty">In diesem Paket sind keine {word} codiert.</p>;

  const phase = countBy(S, phaseOf);
  const bbz = countBy(S, (s) => firstLabel(s, 'BALLBESITZZEIT'));
  const start = countBy(S, (s) => firstLabel(s, 'STARTBB'));
  const minute = countBy(S, minuteOf);
  const perGame = countBy(S, (s) => s.timeline || null);
  const topPhase = [...phase.counts].sort((a, b) => b[1] - a[1])[0];
  const is = (name: string) => (g: string) => g === name;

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
  const rows: SceneRow[] = [...S].sort((a, b) => a.key - b.key).map((s) => ({ s }));

  return (
    <div>
      <div className="facts">
        <div className="fact y"><div className="l">{word}</div><div className="v">{n}</div></div>
        {topPhase && <div className="fact"><div className="l">Häufigste Phase</div><div className="v s">{topPhase[0]} · {topPhase[1]} von {n}</div></div>}
      </div>

      <div className="grid">
        <Bars title="Aus welcher Phase" counts={new Map(PHASES.filter((p) => phase.counts.has(p)).map((p) => [p, phase.counts.get(p)!]))}
          total={n} without={phase.without} format={(l) => l} order="given"
          pick={picker.pk('Phase', { format: (l) => l, test: (k) => (s) => phaseOf(s) === k, noneTest: (s) => phaseOf(s) === null })} />
        {PHASES.filter((p) => phase.counts.has(p)).map((p) => (
          <Bars key={p} title={p} hint="Unterphase" counts={subPhases(S, p)} total={phase.counts.get(p)!}
            pick={picker.pk(p, { test: (k) => (s) => phaseOf(s) === p && labelsOf(s, is(PHASE_MAIN[p])).includes(k) })} />
        ))}
        <Bars title="Ballbesitzzeit" hint="Dauer des Ballbesitzes bis zum Abschluss" counts={bbz.counts} total={n} without={bbz.without} order="natural" format={sec}
          pick={picker.pk('Ballbesitzzeit', { groups: is('BALLBESITZZEIT'), format: sec })} />
        <Bars title="Start des Ballbesitzes" hint="Drittel, in dem der Ballbesitz beginnt" counts={start.counts} total={n} without={start.without} order="natural" format={third}
          pick={picker.pk('Start Ballbesitz', { groups: is('STARTBB'), format: third })} />
        <Bars title="Spielminute" counts={minute.counts} total={n} without={minute.without} order="natural" format={(l) => `${l} Min.`}
          pick={picker.pk('Spielminute', { format: (l) => `${l} Min.`, test: (k) => (s) => minuteOf(s) === k, noneTest: (s) => minuteOf(s) === null })} />
        <Bars title="Nach Spiel" counts={perGame.counts} total={n} without={perGame.without} format={(l) => l}
          pick={picker.pk('Spiel', { format: (l) => l, test: (k) => (s) => s.timeline === k, noneTest: (s) => !s.timeline })} />
        <SceneList id="ov-szenen" rows={rows} columns={columns} filter={picker.filter} onClear={picker.clear} clips={clips}
          unit={(k) => `${k} ${k === 1 ? one : word}`}
          clip={({ s }) => ({
            title: `${one}${side === 'tor' && players(labelsOf(s, isScorerGroup)) ? ` von ${players(labelsOf(s, isScorerGroup))}` : ''}${firstLabel(s, 'SPIELMINUTE') ? ` · ${firstLabel(s, 'SPIELMINUTE')}. Min.` : ''}`,
            sub: [s.timeline, phaseOf(s), subPhaseOf(s), s.notes].filter(Boolean).join(' · '),
          })} />
      </div>
    </div>
  );
}
