import type { ReactNode } from 'react';
import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { pretty, type GoalType } from '../lib/players';
import { scenesOf } from '../lib/stats';
import { changeInsights, insights, type Dim } from '../lib/insights';
import Bars, { NONE, type CmpCounts } from './Bars';
import Insights from './Insights';
import Pitch from './Pitch';
import Scenes, { usePicker, type ClipInfo, type Column, type PickOpts, type Picker, type SceneRow } from './SceneList';

/** Das Vergleichspaket (falls geladen). */
export interface Compare { scenes: Scene[]; clips: Map<string, VFile[]>; name: string }

/** Eine Card eines Bereichs, komplett aus den Szenen beschrieben. */
export interface CardDef {
  card: string;
  title: string;
  hint?: string;
  /** Werte einer Szene in dieser Card (leer = keine Kategorie zugewiesen). */
  values: (s: Scene) => string[];
  /** Nur diese Szenen zählen für die Card (z. B. Unterphase nur bei passender Phase). */
  only?: (s: Scene) => boolean;
  format?: (k: string) => string;
  order?: 'count' | 'natural' | 'given';
  /** Feste Reihenfolge für order: 'given'. */
  keys?: string[];
  pitch?: 'abschluss' | 'assist';
  /** Für die Auffälligkeiten: Name im Satz und Einstellungen; false = nicht verwenden. */
  dim?: Partial<Omit<Dim, 'card' | 'values'>> | false;
  /** Nicht als Card zeigen (nur Filter/Auffälligkeiten, z. B. für das Duo-Netz). */
  hidden?: boolean;
}

const countValues = (scenes: Scene[], c: CardDef) => {
  const base = c.only ? scenes.filter(c.only) : scenes;
  const counts = new Map<string, number>();
  let without = 0;
  for (const s of base) {
    const vs = [...new Set(c.values(s))];
    if (!vs.length) without++;
    vs.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
  }
  if (c.order === 'given' && c.keys) {
    const ordered = new Map<string, number>();
    for (const k of c.keys) if (counts.has(k)) ordered.set(k, counts.get(k)!);
    for (const [k, v] of counts) if (!ordered.has(k)) ordered.set(k, v);
    return { counts: ordered, without, total: base.length };
  }
  return { counts, without, total: base.length };
};

/** Filter-Einstellungen aus der Card-Beschreibung. */
export const optsOf = (c: CardDef): PickOpts => ({
  format: c.format ?? pretty,
  test: (k) => (s) => (!c.only || c.only(s)) && c.values(s).includes(k),
  noneTest: (s) => (!c.only || c.only(s)) && c.values(s).length === 0,
});

/**
 * Ein Auswertungsbereich (Übersicht, Abschlüsse, Assists …): Filterleiste mit Clips,
 * Auffälligkeiten und Cards. Mit Vergleichspaket zeigen die Cards Anteile beider Pakete.
 */
export default function Analysis({ scenes, side, clips, cmp, nameA, cards, columns, clip, title, facts, extra }: {
  scenes: Scene[]; side: GoalType; clips: Map<string, VFile[]>; cmp: Compare | null; nameA: string;
  cards: CardDef[]; columns: Column[]; clip: (r: SceneRow) => ClipInfo; title: string;
  facts?: (filtered: Scene[]) => ReactNode;
  extra?: (p: { picker: Picker; sub: (card: string) => Scene[]; subB: ((card: string) => Scene[]) | null; opts: Record<string, PickOpts> }) => ReactNode;
}) {
  const picker = usePicker(side);
  const S = scenesOf(scenes, side);
  const SB = cmp ? scenesOf(cmp.scenes, side) : null;
  const word = side === 'tor' ? 'Tore' : 'Gegentore';
  const one = side === 'tor' ? 'Tor' : 'Gegentor';
  const w = { one, many: word, dat: `${word}n` };
  if (!S.length && !SB?.length) return <p className="empty">In diesem Paket sind keine {word} codiert.</p>;

  const sub = (card: string) => picker.subset(S, card);
  const subB = SB ? (card: string) => picker.subset(SB, card) : null;
  const F = S.filter((s) => picker.passes(s));
  const FB = SB ? SB.filter((s) => picker.passes(s)) : null;
  const opts: Record<string, PickOpts> = Object.fromEntries(cards.map((c) => [c.card, optsOf(c)]));

  const dims: Dim[] = cards.filter((c) => c.dim !== false && !picker.filters.some((f) => f.card === c.card)).map((c) => ({
    card: c.card, label: c.title, format: c.format ?? pretty, compare: true,
    values: (s: Scene) => (c.only && !c.only(s) ? [] : c.values(s)),
    ...(c.dim || {}),
  }));
  const other = side === 'tor' ? 'gegentor' : 'tor';
  const ins = [
    ...(FB && cmp ? changeInsights(F, FB, dims, w, cmp.name) : []),
    ...insights(F, dims, w, { scenes: scenesOf(scenes, other).filter((s) => picker.passes(s)), w: { one: '', many: other === 'tor' ? 'Tore' : 'Gegentore', dat: '' } }, NONE),
  ].slice(0, cmp ? 6 : 5);

  const rows: SceneRow[] = [...S].sort((a, b) => a.key - b.key).map((s) => ({ s }));
  const rowsB: SceneRow[] = SB ? [...SB].sort((a, b) => a.key - b.key).map((s) => ({ s })) : [];
  const names: [string, string] = [nameA, cmp?.name ?? ''];
  const filtered = picker.filters.length > 0;

  return (
    <div>
      <Scenes title={`${title} ${word}`} picker={picker} rows={rows} columns={columns} clips={clips} clip={clip}
        unit={(k) => `${k} ${k === 1 ? one : word}`} nameA={nameA}
        cmp={cmp ? { name: cmp.name, rows: rowsB, clips: cmp.clips } : undefined} />
      <Insights items={ins} n={F.length} picker={picker} opts={opts} />
      <div className="facts">
        <div className="fact y">
          <div className="l">{word}{filtered ? ' mit diesen Filtern' : ''}{cmp ? ` · ${nameA}` : ''}</div>
          <div className="v">{F.length}{filtered && <small> von {S.length}</small>}</div>
        </div>
        {FB && SB && cmp && (
          <div className="fact cmpf">
            <div className="l">{word}{filtered ? ' mit diesen Filtern' : ''} · {cmp.name}</div>
            <div className="v">{FB.length}{filtered && <small> von {SB.length}</small>}</div>
          </div>
        )}
        {facts?.(F)}
      </div>
      <div className="grid">
        {cards.filter((c) => !c.hidden).map((c) => {
          const a = countValues(sub(c.card), c);
          const b = subB ? countValues(subB(c.card), c) : null;
          const cmpCounts: CmpCounts | undefined = b ? { counts: b.counts, total: b.total, without: b.without } : undefined;
          const pick = picker.pk(c.card, opts[c.card]);
          return c.pitch
            ? <Pitch key={c.card} title={c.title} kind={c.pitch} counts={a.counts} without={a.without} pick={pick} cmp={cmpCounts} total={a.total} names={names} />
            : <Bars key={c.card} title={c.title} hint={c.hint} counts={a.counts} total={a.total} without={a.without}
                order={c.order} format={c.format} pick={pick} cmp={cmpCounts} />;
        })}
        {extra?.({ picker, sub, subB, opts })}
      </div>
    </div>
  );
}
