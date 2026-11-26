import type { RealmFile, Table } from './realm';

export interface Scene {
  key: number;
  id: string;
  row: string;
  timeline: string;
  number: number | null;
  start: number | null;
  end: number | null;
  notes: string;
  path: string;
  originalGroup: string;
  /** Labelgruppe -> Labels, genau wie in SportsCode gesetzt */
  labels: Record<string, string[]>;
}

export interface LabelGroup { group: string; labels: string[]; used: Map<string, number> }

export interface SportsCodeData {
  scenes: Scene[];
  rows: { key: number; name: string; color: string }[];
  groups: LabelGroup[];
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' ? v : null);

export function tableByName(rf: RealmFile, name: string): Table | undefined {
  return rf.tables.find((t) => t.name === name || t.name === `class_${name}`);
}

export function extractSportsCode(rf: RealmFile): SportsCodeData {
  const inst = tableByName(rf, 'RealmInstance');
  if (!inst) throw new Error('In der Datenbank gibt es keine SportsCode-Szenen (Tabelle RealmInstance fehlt).');
  const labelTable = tableByName(rf, 'RealmLabel');
  const rowTable = tableByName(rf, 'RealmRow');
  const groupTable = tableByName(rf, 'RealmLabelGroup');

  const labelByKey = new Map((labelTable?.rows ?? []).map((l) => [l._key, { label: str(l.label), group: str(l.group) }]));
  const rows = (rowTable?.rows ?? []).map((r) => ({ key: r._key, name: str(r.name), color: str(r.color) }));
  const rowName = new Map(rows.map((r) => [r.key, r.name]));

  const scenes: Scene[] = inst.rows.map((r) => {
    const labels: Record<string, string[]> = {};
    const keys = Array.isArray(r.labels) ? (r.labels as number[]) : [];
    for (const k of keys) {
      const l = labelByKey.get(k);
      if (!l) continue;
      (labels[l.group] ??= []).push(l.label);
    }
    const rowKey = num(r.row);
    return {
      key: r._key, id: str(r.id), row: (rowKey !== null ? rowName.get(rowKey) : undefined) ?? str(r.originalGroupName),
      timeline: str(r.timelineName), number: num(r.number), start: num(r.startTime), end: num(r.endTime),
      notes: str(r.notes), path: str(r.path), originalGroup: str(r.originalGroupName), labels,
    };
  });
  scenes.sort((a, b) => a.key - b.key);

  // Labelgruppen: Reihenfolge aus dem Label-Window (RealmLabelGroup), ergänzt um Gruppen, die nur in Szenen vorkommen
  const groups = new Map<string, LabelGroup>();
  for (const g of groupTable?.rows ?? []) {
    const name = str(g.group);
    groups.set(name, { group: name, labels: Array.isArray(g.labels) ? (g.labels as string[]) : [], used: new Map() });
  }
  for (const s of scenes) {
    for (const [g, ls] of Object.entries(s.labels)) {
      if (!groups.has(g)) groups.set(g, { group: g, labels: [], used: new Map() });
      const G = groups.get(g)!;
      for (const l of ls) {
        G.used.set(l, (G.used.get(l) ?? 0) + 1);
        if (!G.labels.includes(l)) G.labels.push(l);
      }
    }
  }
  return { scenes, rows, groups: [...groups.values()] };
}
