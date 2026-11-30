import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { isAssistGroup, isScorerGroup, labelsOf, parsePlayer, pretty, type GoalType } from '../lib/players';
import { countBy, firstLabel, minuteBucket, PHASE_MAIN, phaseOf, PHASES, scenesOf, subPhases } from '../lib/stats';
import Bars from './Bars';
import Scenes, { usePicker, type Column, type SceneRow } from './SceneList';

const sec = (l: string) => `${l.replace('-', '–')} Sek.`;
const third = (l: string) => ({ 1: '1 · eigenes Drittel', 2: '2 · Mittleres Drittel', 3: '3 · Gegnerisches Drittel' }[l] ?? `Drittel ${l}`);
const players = (ls: string[]) => ls.map((l) => { const p = parsePlayer(l); return p.number ? `#${p.number} ${p.name}` : p.name; }).join(', ');
const lab = (s: Scene, group: string) => { const l = firstLabel(s, group); return l ? pretty(l) : '–'; };
const minuteOf = (s: Scene) => { const l = firstLabel(s, 'SPIELMINUTE'); return l ? minuteBucket(l) : null; };
const subPhaseOf = (s: Scene) => { const p = phaseOf(s); return p ? labelsOf(s, (g) => g === PHASE_MAIN[p]).map(pretty).join(', ') : ''; };
const is = (name: string) => (g: string) => g === name;

export default function Overview({ scenes, side, clips }: { scenes: Scene[]; side: GoalType; clips: Map<string, VFile[]> }) {
  const picker = usePicker(side);
  const S = scenesOf(scenes, side);
  const word = side === 'tor' ? 'Tore' : 'Gegentore';
  const one = side === 'tor' ? 'Tor' : 'Gegentor';
  const n = S.length;
  if (!n) return <p className="empty">In diesem Paket sind keine {word} codiert.</p>;

  // Jede Card zählt die Szenen, die zu den Filtern der anderen Cards passen.
  const sub = (card: string) => picker.subset(S, card);
  const F = S.filter((s) => picker.passes(s));
  const filtered = picker.filters.length > 0;
  const phaseS = sub('Phase'), phase = countBy(phaseS, phaseOf);
  const bbzS = sub('Ballbesitzzeit'), bbz = countBy(bbzS, (s) => firstLabel(s, 'BALLBESITZZEIT'));
  const startS = sub('Start Ballbesitz'), start = countBy(startS, (s) => firstLabel(s, 'STARTBB'));
  const minS = sub('Spielminute'), minute = countBy(minS, minuteOf);
  const gameS = sub('Spiel'), perGame = countBy(gameS, (s) => s.timeline || null);
  const topPhase = [...countBy(F, phaseOf).counts].sort((a, b) => b[1] - a[1])[0];
  const allPhases = PHASES.filter((p) => S.some((s) => phaseOf(s) === p));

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
      <Scenes title={`Übersicht ${word}`} picker={picker} rows={rows} columns={columns} clips={clips}
        unit={(k) => `${k} ${k === 1 ? one : word}`}
        clip={({ s }) => ({
          title: `${one}${side === 'tor' && players(labelsOf(s, isScorerGroup)) ? ` von ${players(labelsOf(s, isScorerGroup))}` : ''}${firstLabel(s, 'SPIELMINUTE') ? ` · ${firstLabel(s, 'SPIELMINUTE')}. Min.` : ''}`,
          sub: [s.timeline, phaseOf(s), subPhaseOf(s), s.notes].filter(Boolean).join(' · '),
        })} />
      <div className="facts">
        <div className="fact y"><div className="l">{word}{filtered ? ' mit diesen Filtern' : ''}</div><div className="v">{F.length}{filtered && <small> von {n}</small>}</div></div>
        {topPhase && <div className="fact"><div className="l">Häufigste Phase</div><div className="v s">{topPhase[0]} · {topPhase[1]} von {F.length}</div></div>}
      </div>

      <div className="grid">
        <Bars title="Aus welcher Phase" counts={new Map(PHASES.filter((p) => phase.counts.has(p)).map((p) => [p, phase.counts.get(p)!]))}
          total={phaseS.length} without={phase.without} format={(l) => l} order="given"
          pick={picker.pk('Phase', { format: (l) => l, test: (k) => (s) => phaseOf(s) === k, noneTest: (s) => phaseOf(s) === null })} />
        {allPhases.map((p) => {
          const pS = sub(p).filter((s) => phaseOf(s) === p);
          return (
            <Bars key={p} title={p} hint="Unterphase" counts={subPhases(pS, p)} total={pS.length}
              pick={picker.pk(p, { test: (k) => (s) => phaseOf(s) === p && labelsOf(s, is(PHASE_MAIN[p])).includes(k) })} />
          );
        })}
        <Bars title="Ballbesitzzeit" hint="Dauer des Ballbesitzes bis zum Abschluss" counts={bbz.counts} total={bbzS.length} without={bbz.without} order="natural" format={sec}
          pick={picker.pk('Ballbesitzzeit', { groups: is('BALLBESITZZEIT'), format: sec })} />
        <Bars title="Start des Ballbesitzes" hint="Drittel, in dem der Ballbesitz beginnt" counts={start.counts} total={startS.length} without={start.without} order="natural" format={third}
          pick={picker.pk('Start Ballbesitz', { groups: is('STARTBB'), format: third })} />
        <Bars title="Spielminute" counts={minute.counts} total={minS.length} without={minute.without} order="natural" format={(l) => `${l} Min.`}
          pick={picker.pk('Spielminute', { format: (l) => `${l} Min.`, test: (k) => (s) => minuteOf(s) === k, noneTest: (s) => minuteOf(s) === null })} />
        <Bars title="Nach Spiel" counts={perGame.counts} total={gameS.length} without={perGame.without} format={(l) => l}
          pick={picker.pk('Spiel', { format: (l) => l, test: (k) => (s) => s.timeline === k, noneTest: (s) => !s.timeline })} />
      </div>
    </div>
  );
}
