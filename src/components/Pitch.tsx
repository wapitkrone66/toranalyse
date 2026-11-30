import type { KeyboardEvent } from 'react';
import { NONE, NONE_TEXT, type CmpCounts, type Pick } from './Bars';

/** Spielfeld mit den Zonen aus dem SportsCode-Label-Window, Angriffsrichtung nach oben. */
type Rect = [number, number, number, number];
interface Layout { vb: string; lines: JSX.Element; zones: Record<string, Rect | { path: string; lx: number; ly: number }> }

const LAYOUTS: Record<'abschluss' | 'assist', Layout> = {
  // Strafraum mit Zonen 1–10, Zone 11 = außerhalb des Strafraums
  abschluss: {
    vb: '0 0 300 250',
    lines: <><rect x="40" y="10" width="220" height="120" className="ln" /><rect x="100" y="10" width="100" height="40" className="ln" /><rect x="128" y="2" width="44" height="8" className="ln" /><path d="M118 130 A44 44 0 0 0 182 130" className="ln" /></>,
    zones: {
      1: [40, 10, 60, 60], 5: [40, 70, 60, 60], 2: [100, 10, 50, 40], 3: [150, 10, 50, 40], 6: [100, 50, 50, 40], 7: [150, 50, 50, 40],
      9: [100, 90, 50, 40], 10: [150, 90, 50, 40], 4: [200, 10, 60, 60], 8: [200, 70, 60, 60],
      11: { path: 'M10 10 H40 V130 H260 V10 H290 V240 H10 Z', lx: 150, ly: 192 },
    },
  },
  // Angriffshälfte mit Zonen 1–12
  assist: {
    vb: '0 0 240 320',
    lines: <><rect x="50" y="10" width="140" height="70" className="ln" /><rect x="90" y="10" width="60" height="24" className="ln" /><line x1="10" y1="226" x2="230" y2="226" className="ln" /><circle cx="120" cy="226" r="30" className="ln" /></>,
    zones: {
      1: [10, 10, 40, 70], 2: [50, 10, 40, 70], 3: [90, 10, 60, 70], 4: [150, 10, 40, 70], 5: [190, 10, 40, 70],
      6: [10, 80, 40, 80], 7: [50, 80, 140, 80], 8: [190, 80, 40, 80],
      9: [10, 160, 40, 150], 10: [50, 160, 140, 66], 12: [50, 226, 140, 84], 11: [190, 160, 40, 150],
    },
  },
};

interface Props {
  title: string; kind: 'abschluss' | 'assist'; counts: Map<string, number>; without: number; pick?: Pick;
  /** Vergleich: zweites Feld daneben, Werte als Anteil vom jeweiligen Gesamtwert. */
  cmp?: CmpCounts; total?: number; names?: [string, string];
}

function Field({ kind, counts, title, pick, pctOf, max, caption }: {
  kind: 'abschluss' | 'assist'; counts: Map<string, number>; title: string; pick?: Pick;
  /** Wenn gesetzt: Anteil in Prozent anzeigen (Gesamtwert). */
  pctOf?: number; max: number; caption?: string;
}) {
  const L = LAYOUTS[kind];
  const val = (n: number) => (pctOf ? (100 * n) / pctOf : n);
  return (
    <figure className="pfig">
      <svg className="pitch" viewBox={L.vb} role="img" aria-label={caption ? `${title} ${caption}` : title}>
        <rect x="10" y="10" width={kind === 'abschluss' ? 280 : 220} height={kind === 'abschluss' ? 230 : 300} className="turf" />
        {L.lines}
        {Object.entries(L.zones).map(([z, r]) => {
          const n = counts.get(z) ?? 0;
          const op = n ? 0.25 + 0.7 * (val(n) / max) : 0;
          const isRect = Array.isArray(r);
          const [cx, cy] = isRect ? [r[0] + r[2] / 2, r[1] + r[3] / 2] : [r.lx, r.ly];
          const dark = op > 0.55;
          const can = !!pick && n > 0;
          const sel = pick?.selected === z;
          const shown = pctOf ? `${Math.round(val(n))}%` : String(n);
          return (
            <g key={z} className={`${can ? 'zclick' : ''}${sel ? ' zsel' : ''}`}
              {...(can ? {
                role: 'button', tabIndex: 0, 'aria-pressed': sel, 'aria-label': `Zone ${z}: ${n} Szenen anzeigen`,
                onClick: () => pick!.onPick(z),
                onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick!.onPick(z); } },
              } : {})}>
              <title>{`Zone ${z}: ${n}${pctOf ? ` (${Math.round(val(n))} %)` : ''}`}</title>
              {isRect
                ? <rect x={r[0]} y={r[1]} width={r[2]} height={r[3]} className="zone" fillOpacity={op} />
                : <path d={r.path} className="zone" fillOpacity={op * 0.8} />}
              {n > 0
                ? <><text x={cx} y={cy + 2} className={`zn${dark ? ' dk' : ''}${pctOf ? ' zp' : ''}`}>{shown}</text><text x={cx} y={cy + 14} className={`zl${dark ? ' dk' : ''}`}>Zone {z}</text></>
                : <text x={cx} y={cy + 4} className="z0">{z}</text>}
            </g>
          );
        })}
      </svg>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

export default function Pitch({ title, kind, counts, without, pick, cmp, total = 0, names }: Props) {
  const known = new Set(Object.keys(LAYOUTS[kind].zones));
  const unknown = [...counts.entries()].filter(([z]) => !known.has(z));
  const noneBtn = (n: number) => (pick
    ? <button type="button" className={`fbtn${pick.selected === NONE ? ' sel' : ''}`} aria-pressed={pick.selected === NONE} onClick={() => pick.onPick(NONE)}>{NONE_TEXT}: {n}</button>
    : `${NONE_TEXT}: ${n}`);
  if (cmp) {
    const share = (m: Map<string, number>, t: number) => Math.max(0, ...[...m.values()].map((n) => (t ? (100 * n) / t : 0)));
    const max = Math.max(1e-9, share(counts, total), share(cmp.counts, cmp.total));
    return (
      <div className="card wide2">
        <h3>{title}</h3>
        <p className="hint">Anteil an allen Szenen des jeweiligen Pakets</p>
        <div className="pfields">
          <Field kind={kind} counts={counts} title={title} pick={pick} pctOf={total || 1} max={max} caption={names?.[0]} />
          <Field kind={kind} counts={cmp.counts} title={title} pick={pick} pctOf={cmp.total || 1} max={max} caption={names?.[1]} />
        </div>
        {(without > 0 || cmp.without > 0) && <p className="foot">{noneBtn(without)} · im Vergleichspaket {cmp.without}</p>}
      </div>
    );
  }
  return (
    <div className="card">
      <h3>{title}</h3>
      <Field kind={kind} counts={counts} title={title} pick={pick} max={Math.max(1, ...counts.values())} />
      {(without > 0 || unknown.length > 0) && (
        <p className="foot">
          {without > 0 && noneBtn(without)}
          {unknown.length > 0 && ` · nicht im Raster: ${unknown.map(([z, n]) => `${z} (${n})`).join(', ')}`}
        </p>
      )}
    </div>
  );
}
