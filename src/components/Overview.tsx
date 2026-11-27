import type { Scene } from '../lib/sportscode';
import type { GoalType } from '../lib/players';
import { countBy, firstLabel, minuteBucket, phaseOf, PHASES, scenesOf, subPhases } from '../lib/stats';
import Bars from './Bars';

const sec = (l: string) => `${l.replace('-', '–')} Sek.`;
const third = (l: string) => ({ 1: '1 · eigenes Drittel', 2: '2 · Mittleres Drittel', 3: '3 · Gegnerisches Drittel' }[l] ?? `Drittel ${l}`);

export default function Overview({ scenes, side }: { scenes: Scene[]; side: GoalType }) {
  const S = scenesOf(scenes, side);
  const word = side === 'tor' ? 'Tore' : 'Gegentore';
  // Spiele = alle Spiele im Paket, in denen ein Tor oder Gegentor codiert ist
  const games = new Set(scenes.map((s) => s.timeline || '–'));
  const n = S.length;
  if (!n) return <p className="empty">In diesem Paket sind keine {word} codiert.</p>;

  const phase = countBy(S, phaseOf);
  const bbz = countBy(S, (s) => firstLabel(s, 'BALLBESITZZEIT'));
  const start = countBy(S, (s) => firstLabel(s, 'STARTBB'));
  const minute = countBy(S, (s) => { const l = firstLabel(s, 'SPIELMINUTE'); return l ? minuteBucket(l) : null; });
  const perGame = countBy(S, (s) => s.timeline || null);
  const topPhase = [...phase.counts].sort((a, b) => b[1] - a[1])[0];

  return (
    <div>
      <div className="facts">
        <div className="fact y"><div className="l">{word}</div><div className="v">{n}</div></div>
        <div className="fact"><div className="l">Spiele</div><div className="v">{games.size}</div></div>
        <div className="fact"><div className="l">{word} pro Spiel</div><div className="v">{(n / games.size).toLocaleString('de-DE', { maximumFractionDigits: 1 })}</div></div>
        {topPhase && <div className="fact"><div className="l">Häufigste Phase</div><div className="v s">{topPhase[0]} · {topPhase[1]} von {n}</div></div>}
      </div>
      <p className="hint obhint">Spiele = alle Spiele im Paket mit mindestens einem codierten Tor oder Gegentor. Spiele ohne Tore und Gegentore kennt die Datenbank nicht.</p>

      <div className="grid">
        <Bars title="Aus welcher Phase" counts={new Map(PHASES.filter((p) => phase.counts.has(p)).map((p) => [p, phase.counts.get(p)!]))}
          total={n} without={phase.without} format={(l) => l} order="given" />
        {PHASES.filter((p) => phase.counts.has(p)).map((p) => (
          <Bars key={p} title={p} hint="Unterphase" counts={subPhases(S, p)} total={phase.counts.get(p)!} />
        ))}
        <Bars title="Ballbesitzzeit" hint="Dauer des Ballbesitzes bis zum Abschluss" counts={bbz.counts} total={n} without={bbz.without} order="natural" format={sec} />
        <Bars title="Start des Ballbesitzes" hint="Drittel, in dem der Ballbesitz beginnt" counts={start.counts} total={n} without={start.without} order="natural" format={third} />
        <Bars title="Spielminute" counts={minute.counts} total={n} without={minute.without} order="natural" format={(l) => `${l} Min.`} />
        <Bars title="Pro Spiel" counts={perGame.counts} total={n} without={perGame.without} format={(l) => l} />
      </div>
    </div>
  );
}
