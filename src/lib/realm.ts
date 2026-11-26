/**
 * Minimaler, rein lesender Parser für Realm-Datenbanken (Dateiformat 20–24),
 * wie Hudl SportsCode sie in "<Name>.SCDatabase/Database/Realm.realm" ablegt.
 * Liest alle Tabellen mit den gängigen Spaltentypen; unbekannte Typen werden
 * als nicht unterstützt markiert statt die ganze Datei abzulehnen.
 */

export type CellValue = string | number | boolean | null | CellValue[];

export interface Column {
  name: string;
  type: number;
  typeName: string;
  isList: boolean;
  nullable: boolean;
  supported: boolean;
}

export interface Table {
  name: string;
  columns: Column[];
  rows: Array<{ _key: number; [col: string]: CellValue }>;
  error?: string;
}

export interface RealmFile {
  fileFormat: number;
  tables: Table[];
}

const TYPE_NAMES: Record<number, string> = {
  0: 'Int', 1: 'Bool', 2: 'String', 4: 'Binary', 6: 'Mixed', 8: 'Timestamp', 9: 'Float',
  10: 'Double', 11: 'Decimal', 12: 'Link', 13: 'LinkList', 14: 'BackLink', 15: 'ObjectId',
  16: 'TypedLink', 17: 'UUID',
};

const ATTR_NULLABLE = 16;
const ATTR_LIST = 32;

interface Header { inner: boolean; refs: boolean; ctx: boolean; wt: number; w: number; size: number }

export function readRealm(buf: ArrayBuffer): RealmFile {
  const B = new Uint8Array(buf);
  const dv = new DataView(buf);
  if (B.length < 24 || String.fromCharCode(B[16], B[17], B[18], B[19]) !== 'T-DB') {
    throw new Error('Die Datei ist keine Realm-Datenbank.');
  }
  const sel = B[23] & 1;
  const fileFormat = B[20 + sel];
  const topRef = Number(dv.getBigUint64(sel ? 8 : 0, true));
  const td = new TextDecoder('utf-8');

  const check = (r: number) => {
    if (r <= 0 || r + 8 > B.length || r % 8 !== 0) throw new Error(`Ungültiger Verweis ${r} in der Datenbank.`);
  };
  const hdr = (r: number): Header => {
    check(r);
    const f = B[r + 4];
    return {
      inner: !!(f & 0x80), refs: !!(f & 0x40), ctx: !!(f & 0x20), wt: (f >> 3) & 3,
      w: (1 << (f & 7)) >> 1, size: (B[r + 5] << 16) | (B[r + 6] << 8) | B[r + 7],
    };
  };
  const ints = (r: number): number[] => {
    const H = hdr(r);
    if (H.wt !== 0) throw new Error('Unerwarteter Array-Typ.');
    const { w, size: n } = H; const d = r + 8; const o = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      let v = 0;
      if (w === 0) v = 0;
      else if (w < 8) { const bit = i * w; v = (B[d + (bit >> 3)] >> (bit & 7)) & ((1 << w) - 1); }
      else if (w === 8) v = dv.getInt8(d + i);
      else if (w === 16) v = dv.getInt16(d + 2 * i, true);
      else if (w === 32) v = dv.getInt32(d + 4 * i, true);
      else v = Number(dv.getBigInt64(d + 8 * i, true));
      o[i] = v;
    }
    return o;
  };
  const strs = (r: number): (string | null)[] => {
    const H = hdr(r);
    if (H.wt === 1 && !H.refs) {
      const res: (string | null)[] = [];
      for (let i = 0; i < H.size; i++) {
        if (H.w === 0) { res.push(''); continue; }
        const s = r + 8 + i * H.w; const pad = B[s + H.w - 1];
        res.push(pad === H.w ? null : td.decode(B.subarray(s, s + H.w - 1 - pad)));
      }
      return res;
    }
    if (H.refs && !H.ctx) {
      const v = ints(r); const offs = ints(v[0]); const blob = v[1];
      const data = B.subarray(blob + 8, blob + 8 + hdr(blob).size);
      const nulls = v.length > 2 && v[2] && v[2] % 2 === 0 ? ints(v[2]) : null;
      const res: (string | null)[] = []; let p = 0;
      offs.forEach((o, i) => { res.push(nulls && nulls[i] ? null : td.decode(data.subarray(p, o - 1))); p = o; });
      return res;
    }
    if (H.refs && H.ctx) {
      return ints(r).map((x) => (x === 0 ? null : td.decode(B.subarray(x + 8, x + 8 + hdr(x).size - 1))));
    }
    throw new Error('Unbekanntes Textformat.');
  };
  const leaves = (r: number, off: number): Array<[number[], number[]]> => {
    const H = hdr(r); const v = ints(r);
    if (H.inner) {
      const k = v[0]; const koffs = k % 2 === 0 ? ints(k) : null;
      const children = v.slice(2).filter((x) => x && x % 2 === 0);
      return children.flatMap((c, i) => leaves(c, off + (koffs ? koffs[i] : i * 2 ** (k >> 1))));
    }
    const k = v[0];
    const keys = k % 2 === 0 ? ints(k).map((x) => off + x) : Array.from({ length: k >> 1 }, (_, i) => off + i);
    return [[keys, v.slice(1)]];
  };
  const bplus = <T>(r: number, leaf: (r: number) => T[]): T[] => {
    if (!r) return [];
    const H = hdr(r);
    if (H.inner && H.refs) return ints(r).slice(1).filter((x) => x && x % 2 === 0).flatMap((x) => bplus(x, leaf));
    return leaf(r);
  };
  const doubles = (r: number, f32: boolean): (number | null)[] => {
    const H = hdr(r); const o: (number | null)[] = [];
    for (let i = 0; i < H.size; i++) {
      const v = f32 ? dv.getFloat32(r + 8 + 4 * i, true) : dv.getFloat64(r + 8 + 8 * i, true);
      o.push(Number.isNaN(v) ? null : v);
    }
    return o;
  };
  const intNull = (r: number): (number | null)[] => {
    const v = ints(r); const nul = v[0];
    return v.slice(1).map((x) => (x === nul ? null : x));
  };
  const timestamps = (r: number): (string | null)[] => {
    const v = ints(r); const sec = intNull(v[0]); const ns = ints(v[1]);
    return sec.map((s, i) => (s === null ? null : new Date(s * 1000 + Math.floor(ns[i] / 1e6)).toISOString()));
  };

  function scalarLeaf(t: number, nullable: boolean, r: number): CellValue[] | null {
    switch (t) {
      case 0: return nullable ? intNull(r) : ints(r);
      case 1: return (nullable ? intNull(r) : ints(r)).map((x) => (x === null ? null : !!x));
      case 2: return strs(r);
      case 8: return timestamps(r);
      case 9: return doubles(r, true);
      case 10: return doubles(r, false);
      case 12: return ints(r).map((x) => (x ? x - 1 : null));
      default: return null;
    }
  }

  const top = ints(topRef);
  const names = strs(top[0]);
  const tabRefs = ints(top[1]);

  const tables: Table[] = names.map((name, ti) => {
    const table: Table = { name: name ?? `Tabelle ${ti}`, columns: [], rows: [] };
    try {
      const tt = ints(tabRefs[ti]); const spec = ints(tt[0]);
      const types = ints(spec[0]); const colNames = strs(spec[1]); const attrs = ints(spec[2]);
      const colKeys = spec[5] ? ints(spec[5]) : types.map((_, i) => i);
      table.columns = colNames.map((n, i) => {
        const t = types[i]; const isList = !!(attrs[i] & ATTR_LIST);
        const supported = t === 13 || (isList ? [0, 2, 10].includes(t) : [0, 1, 2, 8, 9, 10, 12].includes(t));
        return { name: n ?? `Spalte ${i}`, type: t, typeName: (TYPE_NAMES[t] ?? `Typ ${t}`) + (isList ? '-Liste' : ''), isList, nullable: !!(attrs[i] & ATTR_NULLABLE), supported };
      });
      const rows = new Map<number, Table['rows'][number]>();
      if (!tt[2] || tt[2] % 2 === 1) return table;
      for (const [keys, cols] of leaves(tt[2], 0)) {
        keys.forEach((k) => rows.set(k, { _key: k }));
        table.columns.forEach((c, ci) => {
          const leaf = cols[colKeys[ci] & 0xffff];
          let vals: CellValue[] | null = null;
          try {
            if (leaf === undefined || !c.supported) vals = null;
            else if (c.type === 13) vals = ints(leaf).map((x) => bplus(x, ints));
            else if (c.isList) vals = ints(leaf).map((x) => bplus<CellValue>(x, (r) => scalarLeaf(c.type, c.nullable, r) ?? []));
            else vals = scalarLeaf(c.type, c.nullable, leaf);
          } catch (e) {
            c.supported = false; vals = null;
          }
          keys.forEach((k, i) => { rows.get(k)![c.name] = vals ? vals[i] ?? null : null; });
        });
      }
      table.rows = [...rows.values()];
    } catch (e) {
      table.error = (e as Error).message;
    }
    return table;
  });

  return { fileFormat, tables };
}
