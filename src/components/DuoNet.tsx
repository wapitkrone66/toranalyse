import { useId, type KeyboardEvent } from 'react';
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
 * Spielerduo-Netz: Spieler als Kreise, Linien von Vorlagengeber zu Torschütze.
 * Linienstärke = Anzahl Tore des Duos. Ein Klick auf eine Linie filtert auf das Duo.
 */
export default function DuoNet({ scenes, pick, title = 'Spielerduos' }: { scenes: Scene[]; pick: Pick; title?: string }) {
  const edges = new Map<string, number>();
  for (const s of scenes) for (const d of duosOf(s)) edges.set(d, (edges.get(d) ?? 0) + 1);
  const involve = new Map<string, number>();
  for (const [k, c] of edges) for (const p of k.split(SEP)) involve.set(p, (involve.get(p) ?? 0) + c);
  const players = [...involve.keys()].sort((a, b) => (involve.get(b)! - involve.get(a)!) || a.localeCompare(b, 'de'));

  const W = 640, H = 470, cx = W / 2, cy = H / 2 + 4, R = Math.min(W, H) / 2 - 62;
  const pos = new Map(players.map((p, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(players.length, 1);
    return [p, { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) }];
  }));
  const maxE = Math.max(1, ...edges.values());
  const maxI = Math.max(1, ...involve.values());
  const rad = (p: string) => 13 + 9 * (involve.get(p)! / maxI);
  const sel = pick.selected;
  const mid = `duo-arrow-${useId().replace(/[^a-zA-Z0-9-]/g, '')}`;
  const selPlayers = sel ? sel.split(SEP) : [];

  if (!edges.size) return <div className="card wide"><h3>{title}</h3><p className="empty">Keine Tore mit Torschütze und Assistgeber.</p></div>;

  const onKey = (k: string) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick.onPick(k); } };

  return (
    <div className="card wide">
      <h3>{title}</h3>
      <p className="hint">Wer legt wem auf? Linie vom Vorlagengeber zum Torschützen, je dicker, desto mehr Tore. Linie anklicken, um die Szenen zu filtern.</p>
      <svg className="duonet" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Spielerduo-Netz">
        <defs>
          <marker id={mid} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" className="duo-head" />
          </marker>
        </defs>
        {[...edges].sort((a, b) => a[1] - b[1]).map(([k, c]) => {
          const [from, to] = k.split(SEP);
          const A = pos.get(from)!, B = pos.get(to)!;
          // leicht gebogen, damit A→B und B→A getrennt sichtbar sind
          const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
          const qx = mx - (dy / len) * 26, qy = my + (dx / len) * 26;
          // Endpunkt am Kreisrand des Torschützen
          const ex = B.x - ((B.x - qx) / Math.hypot(B.x - qx, B.y - qy)) * (rad(to) + 3);
          const ey = B.y - ((B.y - qy) / Math.hypot(B.x - qx, B.y - qy)) * (rad(to) + 3);
          const d = `M${A.x},${A.y} Q${qx},${qy} ${ex},${ey}`;
          const on = sel === k, dim = sel && !on;
          return (
            <g key={k} className={`duo-e${on ? ' on' : ''}${dim ? ' dim' : ''}`} role="button" tabIndex={0}
              aria-label={`${duoText(k)}: ${c} ${c === 1 ? 'Tor' : 'Tore'}`} aria-pressed={on}
              onClick={() => pick.onPick(k)} onKeyDown={onKey(k)}>
              <title>{`${duoText(k)}: ${c} ${c === 1 ? 'Tor' : 'Tore'}`}</title>
              <path d={d} className="duo-hit" />
              <path d={d} className="duo-line" strokeWidth={2 + 6 * (c / maxE)} markerEnd={`url(#${mid})`} />
              {c > 1 && <text x={qx} y={qy + 4} className="duo-c">{c}</text>}
            </g>
          );
        })}
        {players.map((p) => {
          const { x, y } = pos.get(p)!; const r = rad(p); const pl = parsePlayer(p);
          const hl = selPlayers.includes(p);
          const below = y >= cy - 4;
          return (
            <g key={p} className={`duo-n${hl ? ' on' : ''}${sel && !hl ? ' dim' : ''}`}>
              <title>{`${duoText(p)}: an ${involve.get(p)} Duo-Toren beteiligt`}</title>
              <circle cx={x} cy={y} r={r} />
              <text x={x} y={y + 5} className="duo-num">{pl.number ?? '–'}</text>
              <text x={x} y={below ? y + r + 15 : y - r - 7} className="duo-name">{short(p)}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
