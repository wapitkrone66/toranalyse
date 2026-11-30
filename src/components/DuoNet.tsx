import { useId, useState, type KeyboardEvent } from 'react';
import type { Scene } from '../lib/sportscode';
import { isAssistGroup, isScorerGroup, labelsOf, norm, parsePlayer } from '../lib/players';
import type { Pick } from './Bars';

const NOT_A_PLAYER = new Set(['EIGENTOR']);
const SEP = ' → ';
/** Duos einer Szene als „Assistgeber → Torschütze“ (Labels aus dem Label-Window). */
export const duosOf = (s: Scene) => {
  const a = labelsOf(s, isAssistGroup).filter((l) => !NOT_A_PLAYER.has(norm(l)));
  const t = labelsOf(s, isScorerGroup).filter((l) => !NOT_A_PLAYER.has(norm(l)));
  return [...new Set(a.flatMap((x) => t.filter((y) => y !== x).map((y) => `${x}${SEP}${y}`)))];
};
const short = (l: string) => { const p = parsePlayer(l); return p.name || l; };
export const duoText = (k: string) => k.split(SEP).map((l) => { const p = parsePlayer(l); return p.number ? `#${p.number} ${p.name}` : p.name; }).join(SEP);

/**
 * Spielerduos als zwei Spalten: links Vorlagengeber, rechts Torschützen, Linien dazwischen.
 * Die Reihenfolge wird so gewählt, dass sich möglichst wenige Linien kreuzen; die Höhe wächst
 * mit der Zahl der Spieler, damit es auch bei vielen Spielern lesbar bleibt.
 * Linienstärke = Anzahl Tore des Duos. Maus über einen Spieler hebt seine Duos hervor,
 * ein Klick auf eine Linie filtert auf das Duo.
 */
export default function DuoNet({ scenes, pick, title = 'Spielerduos' }: { scenes: Scene[]; pick: Pick; title?: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const edges = new Map<string, number>();
  for (const s of scenes) for (const d of duosOf(s)) edges.set(d, (edges.get(d) ?? 0) + 1);
  const E = [...edges].map(([k, c]) => { const [a, t] = k.split(SEP); return { k, a, t, c }; });
  const tot = (side: 'a' | 't') => {
    const m = new Map<string, number>();
    for (const e of E) m.set(e[side], (m.get(e[side]) ?? 0) + e.c);
    return m;
  };
  const totA = tot('a'), totT = tot('t');
  const byTot = (m: Map<string, number>) => [...m.keys()].sort((x, y) => (m.get(y)! - m.get(x)!) || x.localeCompare(y, 'de'));
  // Kreuzungen verringern: abwechselnd nach dem Schwerpunkt der Partner sortieren
  let left = byTot(totA), right = byTot(totT);
  const bary = (list: string[], other: string[], self: 'a' | 't', m: Map<string, number>) => {
    const idx = new Map(other.map((p, i) => [p, i]));
    const val = (p: string) => {
      let w = 0, sum = 0;
      for (const e of E) if (e[self] === p) { const o = idx.get(self === 'a' ? e.t : e.a)!; sum += o * e.c; w += e.c; }
      return w ? sum / w : 0;
    };
    return [...list].sort((x, y) => (val(x) - val(y)) || (m.get(y)! - m.get(x)!) || x.localeCompare(y, 'de'));
  };
  for (let i = 0; i < 4; i++) { right = bary(right, left, 't', totT); left = bary(left, right, 'a', totA); }

  const ROW = 30, TOP = 44, W = 640, XA = 205, XT = 435;
  const rows = Math.max(left.length, right.length);
  const H = TOP + rows * ROW + 6;
  const y = (i: number, n: number) => TOP + ((rows - n) * ROW) / 2 + i * ROW + ROW / 2;
  const posA = new Map(left.map((p, i) => [p, y(i, left.length)]));
  const posT = new Map(right.map((p, i) => [p, y(i, right.length)]));
  const maxE = Math.max(1, ...edges.values());
  const sel = pick.selected;
  const mid = `duo-arrow-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  // Hervorgehoben: ausgewähltes Duo, sonst die Duos des Spielers unter der Maus
  const lit = (e: { k: string; a: string; t: string }) =>
    sel ? sel === e.k : hover ? (hover === `a:${e.a}` || hover === `t:${e.t}`) : null;
  const nodeLit = (side: 'a' | 't', p: string) => {
    if (sel) return sel.split(SEP)[side === 'a' ? 0 : 1] === p;
    if (!hover) return null;
    if (hover === `${side}:${p}`) return true;
    return E.some((e) => lit(e) && (side === 'a' ? e.a : e.t) === p);
  };

  if (!edges.size) return <div className="card wide"><h3>{title}</h3><p className="empty">Keine Tore mit Torschütze und Assistgeber.</p></div>;

  const onKey = (k: string) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick.onPick(k); } };
  const node = (side: 'a' | 't', p: string, yy: number, total: number) => {
    const pl = parsePlayer(p); const x = side === 'a' ? XA : XT; const st = nodeLit(side, p);
    return (
      <g key={`${side}${p}`} className={`duo-n${st ? ' on' : ''}${st === false ? ' dim' : ''}`}
        onMouseEnter={() => setHover(`${side}:${p}`)} onMouseLeave={() => setHover(null)}>
        <title>{`${duoText(p)}: ${total} ${side === 'a' ? 'Vorlagen' : 'Tore'} in Duos`}</title>
        <rect x={side === 'a' ? 0 : x} y={yy - ROW / 2} width={W - XT} height={ROW} className="duo-hov" />
        <circle cx={x} cy={yy} r={12} />
        <text x={x} y={yy + 5} className="duo-num">{pl.number ?? '–'}</text>
        <text x={side === 'a' ? x - 20 : x + 20} y={yy + 4} className={`duo-name ${side}`}>{short(p)}<tspan className="duo-tot"> {total}</tspan></text>
      </g>
    );
  };

  return (
    <div className="card wide">
      <h3>{title}</h3>
      <p className="hint">Wer legt wem auf? Links Vorlagengeber, rechts Torschützen, je dicker die Linie, desto mehr Tore. Maus über einen Spieler zeigt seine Duos, Linie anklicken filtert die Szenen.</p>
      <svg className="duonet" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Spielerduos">
        <defs>
          <marker id={mid} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" className="duo-head" />
          </marker>
        </defs>
        <text x={XA} y={18} className="duo-col">Vorlage</text>
        <text x={XT} y={18} className="duo-col">Tor</text>
        {[...E].sort((a, b) => Number(!!lit(a)) - Number(!!lit(b)) || a.c - b.c).map((e) => {
          const y1 = posA.get(e.a)!, y2 = posT.get(e.t)!;
          const x1 = XA + 13, x2 = XT - 15, cx = (x1 + x2) / 2;
          const d = `M${x1},${y1} C${cx},${y1} ${cx},${y2} ${x2},${y2}`;
          const st = lit(e);
          const txt = `${duoText(e.k)}: ${e.c} ${e.c === 1 ? 'Tor' : 'Tore'}`;
          return (
            <g key={e.k} className={`duo-e${st ? ' on' : ''}${st === false ? ' dim' : ''}`} role="button" tabIndex={0}
              aria-label={txt} aria-pressed={sel === e.k} onClick={() => pick.onPick(e.k)} onKeyDown={onKey(e.k)}>
              <title>{txt}</title>
              <path d={d} className="duo-hit" />
              <path d={d} className="duo-line" strokeWidth={1.5 + 5 * (e.c / maxE)} markerEnd={`url(#${mid})`} />
              {e.c > 1 && st !== false && <text x={cx} y={(y1 + y2) / 2 + 5} className="duo-c">{e.c}</text>}
            </g>
          );
        })}
        {left.map((p) => node('a', p, posA.get(p)!, totA.get(p)!))}
        {right.map((p) => node('t', p, posT.get(p)!, totT.get(p)!))}
      </svg>
    </div>
  );
}
