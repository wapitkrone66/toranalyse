import { useEffect, useState, type ReactNode } from 'react';
import type { VFile } from '../lib/load';
import type { Scene } from '../lib/sportscode';
import { labelsOf, pretty } from '../lib/players';
import { NONE, NONE_TEXT, type Pick } from './Bars';
import ClipPlayer from './ClipPlayer';
import VideoExport from './VideoExport';

export interface SceneRow { s: Scene; role?: string }
export interface Column { head: string; cell: (r: SceneRow) => ReactNode; cls?: string }
export interface ClipInfo { title: string; sub?: string }
/** Ein aktiver Filter aus einer Card, z. B. „Fuß oder Kopf: Linker Fuß“. */
export interface Filter { card: string; key: string; role?: string; text: string; test: (s: Scene) => boolean }

export interface PickOpts {
  groups?: (g: string) => boolean; role?: string; format?: (l: string) => string;
  test?: (key: string) => (s: Scene) => boolean; noneTest?: (s: Scene) => boolean;
}

/**
 * Filter einer Ansicht. Pro Card kann ein Wert gewählt sein; Werte aus verschiedenen
 * Cards gelten zusammen (UND). Ein zweiter Klick auf denselben Wert nimmt ihn wieder raus.
 */
export function usePicker(resetKey: unknown) {
  const [filters, setFilters] = useState<Filter[]>([]);
  useEffect(() => { setFilters([]); }, [resetKey]);

  const passes = (s: Scene, role?: string, exceptCard?: string) =>
    filters.every((f) => f.card === exceptCard || ((!f.role || f.role === role) && f.test(s)));

  const pk = (card: string, opts: PickOpts): Pick => ({
    selected: filters.find((f) => f.card === card)?.key ?? null,
    onPick: (key) => setFilters((fs) => {
      const rest = fs.filter((f) => f.card !== card);
      if (fs.some((f) => f.card === card && f.key === key)) return rest;
      const { groups = () => false, role, format = pretty, test, noneTest } = opts;
      return [...rest, {
        card, key, role,
        text: `${card}: ${key === NONE ? NONE_TEXT : format(key)}`,
        test: key === NONE
          ? noneTest ?? ((s) => labelsOf(s, groups).length === 0)
          : test ? test(key) : (s) => labelsOf(s, groups).includes(key),
      }];
    }),
  });

  return {
    filters, pk, passes,
    /**
     * Szenen für eine Card: alle anderen Filter angewendet, der eigene nicht (damit man umschalten kann).
     * Filter einer anderen Rolle (z. B. Assist-Filter für eine Tor-Card) zählen hier nicht.
     */
    subset: (scenes: Scene[], card: string, role?: string) => scenes.filter((s) =>
      filters.every((f) => f.card === card || (role && f.role && f.role !== role) || f.test(s))),
    remove: (card: string) => setFilters((fs) => fs.filter((f) => f.card !== card)),
    clear: () => setFilters([]),
  };
}
export type Picker = ReturnType<typeof usePicker>;

/** Popup mit den gefilterten Szenen; ein Klick auf eine Szene spielt den Clip oben im Popup. */
export interface SceneSet { name: string; rows: SceneRow[]; clips: Map<string, VFile[]> }

function ScenesModal({ title, filters, sets, columns, clip, onClose }: {
  title: string; filters: Filter[]; sets: SceneSet[]; columns: Column[];
  clip: (r: SceneRow) => ClipInfo; onClose: () => void;
}) {
  // Im Vergleich: oben umschalten zwischen aktuellem Paket und Vergleichspaket
  const [si, setSi] = useState(0);
  const { rows, clips } = sets[si];
  const firstOf = (i: number) => { const x = sets[i].rows.findIndex((r) => sets[i].clips.has(r.s.id)); return x >= 0 ? x : null; };
  const [cur, setCur] = useState<number | null>(firstOf(0));
  // Auswahl für den Video-Export: anfangs alle Szenen mit Video
  const allWithVideo = (i: number) => new Set(sets[i].rows.flatMap((r, k) => (sets[i].clips.has(r.s.id) ? [k] : [])));
  const [sel, setSel] = useState<Set<number>>(() => allWithVideo(0));
  const pickSet = (i: number) => { setSi(i); setCur(firstOf(i)); setSel(allWithVideo(i)); };
  const withVideo = allWithVideo(si);
  const toggleSel = (k: number) => setSel((old) => { const n = new Set(old); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const allOn = withVideo.size > 0 && [...withVideo].every((k) => sel.has(k));
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      // ← → spulen im Video; ↑ ↓ wechseln die Szene
      if (cur !== null && e.key === 'ArrowUp') { e.preventDefault(); if (cur > 0) setCur(cur - 1); }
      if (cur !== null && e.key === 'ArrowDown') { e.preventDefault(); if (cur < rows.length - 1) setCur(cur + 1); }
    };
    window.addEventListener('keydown', key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = prev; };
  }, [cur, rows.length, onClose]);
  const r = cur !== null ? rows[cur] : null;
  const info = r ? clip(r) : null;
  return (
    <div className="vmodal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="vbox">
        <div className="vhead">
          <div>
            <div className="vtitle">{title}</div>
            {filters.length > 0 && <div className="vsub">{filters.map((f) => f.text).join(' · ')}</div>}
          </div>
          <button type="button" className="btn" onClick={onClose} aria-label="Schließen">✕</button>
        </div>
        {sets.length > 1 && (
          <div className="sidesw settabs" role="tablist" aria-label="Paket">
            {sets.map((st, i) => (
              <button key={i} type="button" role="tab" aria-selected={si === i} className={si === i ? 'on' : ''} onClick={() => pickSet(i)}>
                {st.name} ({st.rows.length})
              </button>
            ))}
          </div>
        )}
        {withVideo.size > 0 && (
          <VideoExport fileName={`Toranalyse ${sets[si].name} – ${title.split(' · ')[0]} (${sel.size} ${sel.size === 1 ? 'Szene' : 'Szenen'})`}
            items={rows.flatMap((row, k) => (sel.has(k) ? [{ files: clips.get(row.s.id) ?? [], ...clip(row) }] : []))} />
        )}
        {r && info && (
          <>
            <ClipPlayer key={si} id={`${si}-${r.s.id}`} files={clips.get(r.s.id) ?? []} />
            <p className="vkeys">Tasten: Leertaste Start/Pause · ← → 1 s spulen (mit Umschalt 5 s) · , . ein Bild · ↑ ↓ Szene wechseln · Esc schließen</p>
            <div className="vnav">
              <button type="button" className="btn" disabled={cur === 0} onClick={() => setCur(cur! - 1)} title="Vorherige Szene (↑)">↑ Vorherige Szene</button>
              <div className="vnow"><b>{info.title}</b>{info.sub && <span className="muted"> · {info.sub}</span>}<span className="muted"> ({cur! + 1}/{rows.length})</span></div>
              <button type="button" className="btn" disabled={cur === rows.length - 1} onClick={() => setCur(cur! + 1)} title="Nächste Szene (↓)">Nächste Szene ↓</button>
            </div>
          </>
        )}
        {!rows.length ? <p className="empty">Keine Szenen für diese Filter.</p> : (
          <div className="tbl mtbl">
            <table>
              <thead><tr>
                {withVideo.size > 0 && (
                  <th className="selc"><input type="checkbox" checked={allOn} aria-label="Alle Szenen für den Video-Export auswählen"
                    title="Alle / keine für den Video-Export" onChange={() => setSel(allOn ? new Set() : withVideo)} /></th>
                )}
                <th>Clip</th>{columns.map((c) => <th key={c.head}>{c.head}</th>)}</tr></thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={`${row.role ?? ''}-${row.s.key}`} className={i === cur ? 'cur' : undefined}>
                    {withVideo.size > 0 && (
                      <td className="selc">
                        {withVideo.has(i) && <input type="checkbox" checked={sel.has(i)} onChange={() => toggleSel(i)}
                          aria-label={`Für Video-Export auswählen: ${clip(row).title}`} />}
                      </td>
                    )}
                    <td>
                      {clips.has(row.s.id)
                        ? <button type="button" className="play" onClick={() => setCur(i)} aria-label={`Clip abspielen: ${clip(row).title}`}>▶</button>
                        : <span className="muted" title="Kein Video im Paket">–</span>}
                    </td>
                    {columns.map((c) => <td key={c.head} className={c.cls}>{c.cell(row)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Filterleiste eines Bereichs (bleibt beim Scrollen oben stehen) mit Knopf, der die
 * passenden Szenen samt Clips in einem Popup öffnet. Die Seite scrollt dabei nicht.
 */
export default function Scenes({ picker, rows: all, columns, clips, clip, unit, title, cmp, nameA }: {
  picker: Picker; rows: SceneRow[]; columns: Column[]; clips: Map<string, VFile[]>;
  clip: (r: SceneRow) => ClipInfo; unit: (n: number) => string; title: string;
  /** Vergleichspaket: Szenen werden mit denselben Filtern gefiltert. */
  cmp?: SceneSet; nameA?: string;
}) {
  const rows = all.filter((r) => picker.passes(r.s, r.role));
  const rowsB = cmp ? cmp.rows.filter((r) => picker.passes(r.s, r.role)) : [];
  const sets: SceneSet[] = [{ name: nameA ?? 'Aktuell', rows, clips }, ...(cmp ? [{ ...cmp, rows: rowsB }] : [])];
  const [open, setOpen] = useState(false);
  const anyVideo = all.some(({ s }) => clips.has(s.id));
  return (
    <>
      <div className="fbar noprint">
        <div className="fchips">
          {picker.filters.length === 0
            ? <span className="muted">Kein Filter. Werte in den Cards anklicken, um zu filtern (mehrere möglich).</span>
            : picker.filters.map((f) => (
              <button key={f.card} type="button" className="chip" onClick={() => picker.remove(f.card)} title="Filter entfernen">
                {f.text} <span aria-hidden="true">✕</span>
              </button>
            ))}
          {picker.filters.length > 1 && <button type="button" className="chip clear" onClick={picker.clear}>Alle entfernen</button>}
        </div>
        <button type="button" className="btn y" onClick={() => setOpen(true)} disabled={!rows.length && !rowsB.length}>
          {unit(rows.length)}{cmp ? ` · ${rowsB.length} im Vergleich` : ''} {anyVideo ? 'ansehen ▶' : 'anzeigen'}
        </button>
      </div>
      {open && <ScenesModal title={`${title} · ${unit(rows.length)}`} filters={picker.filters} sets={sets} columns={columns}
        clip={clip} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Tabelle der (gefilterten) Szenen nur für Druck/PDF. */
export function PrintTable({ picker, rows: all, columns }: { picker: Picker; rows: SceneRow[]; columns: Column[] }) {
  const rows = all.filter((r) => picker.passes(r.s, r.role));
  return (
    <div className="card wide printonly">
      <h3>{picker.filters.length ? 'Szenen' : 'Alle Szenen'} <span className="cnt">{rows.length}</span></h3>
      {picker.filters.length > 0 && <p className="hint">Gefiltert: {picker.filters.map((f) => f.text).join(' · ')}</p>}
      <div className="tbl"><table>
        <thead><tr>{columns.map((c) => <th key={c.head}>{c.head}</th>)}</tr></thead>
        <tbody>{rows.map((row) => (
          <tr key={`${row.role ?? ''}-${row.s.key}`}>{columns.map((c) => <td key={c.head} className={c.cls}>{c.cell(row)}</td>)}</tr>
        ))}</tbody>
      </table></div>
    </div>
  );
}
