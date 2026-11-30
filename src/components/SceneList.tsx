import { useEffect, useState, type ReactNode } from 'react';
import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { labelsOf, pretty } from '../lib/players';
import { NONE, NONE_TEXT, type Pick } from './Bars';
import VideoModal, { type ClipItem } from './VideoModal';

export interface SceneRow { s: Scene; role?: string }
export interface Column { head: string; cell: (r: SceneRow) => ReactNode; cls?: string }
/** Ausgewählter Wert in einer Card, z. B. „Fuß oder Kopf: Linker Fuß“. */
export interface Filter { card: string; key: string; role?: string; text: string; test: (s: Scene) => boolean }

/**
 * Hält den Filter einer Ansicht. pk() macht eine Card anklickbar: ein Klick zeigt in der
 * Szenenliste nur die Szenen mit diesem Wert, ein zweiter Klick hebt den Filter wieder auf.
 */
export function usePicker(listId: string, resetKey: unknown) {
  const [filter, setFilter] = useState<Filter | null>(null);
  useEffect(() => { setFilter(null); }, [resetKey]);
  const pk = (card: string, opts: {
    groups?: (g: string) => boolean; role?: string; format?: (l: string) => string;
    test?: (key: string) => (s: Scene) => boolean; noneTest?: (s: Scene) => boolean;
  }): Pick => ({
    selected: filter?.card === card ? filter.key : null,
    onPick: (key) => {
      if (filter?.card === card && filter.key === key) { setFilter(null); return; }
      const { groups = () => false, role, format = pretty, test, noneTest } = opts;
      setFilter({
        card, key, role,
        text: `${card}: ${key === NONE ? NONE_TEXT : format(key)}`,
        test: key === NONE
          ? noneTest ?? ((s) => labelsOf(s, groups).length === 0)
          : test ? test(key) : (s) => labelsOf(s, groups).includes(key),
      });
      requestAnimationFrame(() => document.getElementById(listId)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    },
  });
  return { filter, clear: () => setFilter(null), pk };
}

/** Tabelle der Szenen mit ▶ zum Abspielen des Clips; zeigt nur die gefilterten Szenen. */
export default function SceneList({ id, rows: all, columns, filter, onClear, clips, clip, unit }: {
  id: string; rows: SceneRow[]; columns: Column[]; filter: Filter | null; onClear: () => void;
  clips: Map<string, VFile[]>; clip: (r: SceneRow) => Omit<ClipItem, 'id'>;
  /** Bezeichnung für die Anzahl, z. B. (n, role) => "3 Tore". */
  unit: (n: number, role?: string) => string;
}) {
  const rows = all.filter((r) => !filter || ((!filter.role || r.role === filter.role) && filter.test(r.s)));
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => { setOpen(null); }, [filter]);
  const items: ClipItem[] = rows.map((r) => ({ id: r.s.id, ...clip(r) }));
  const anyVideo = all.some(({ s }) => clips.has(s.id));
  return (
    <div className="card wide scenes" id={id}>
      <h3>{filter ? 'Szenen' : 'Alle Szenen'} <span className="cnt">{rows.length}</span></h3>
      {filter && (
        <div className="fchip">
          <span>Gefiltert: <b>{filter.text}</b> · {unit(rows.length, filter.role)}</span>
          <button type="button" className="btn noprint" onClick={onClear}>Alle Szenen zeigen ✕</button>
        </div>
      )}
      {anyVideo ? <p className="hint noprint">Auf einen Wert in den Cards klicken, um nur diese Szenen zu sehen. Auf ▶ klicken, um den Clip anzusehen.</p>
        : <p className="hint noprint">Im geladenen Paket sind keine Videos. Zum Ansehen das ganze .SCDatabase-Paket laden.</p>}
      <div className="tbl">
        <table>
          <thead><tr><th className="noprint">Video</th>{columns.map((c) => <th key={c.head}>{c.head}</th>)}</tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={`${r.role ?? ''}-${r.s.key}`}>
                <td className="noprint">
                  {clips.has(r.s.id)
                    ? <button type="button" className="play" onClick={() => setOpen(i)} aria-label={`Video abspielen: ${items[i].title}`}>▶</button>
                    : <span className="muted" title="Kein Video im Paket">–</span>}
                </td>
                {columns.map((c) => <td key={c.head} className={c.cls}>{c.cell(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open !== null && items[open] && <VideoModal items={items} index={open} clips={clips} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}
