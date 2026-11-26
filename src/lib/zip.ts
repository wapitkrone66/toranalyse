/** Kleiner ZIP-Leser (Methoden "stored" und "deflate") über das zentrale Verzeichnis. */
export interface ZipEntry { path: string; size: number; read: () => Promise<ArrayBuffer> }

export async function readZip(buf: ArrayBuffer): Promise<ZipEntry[]> {
  const dv = new DataView(buf);
  const B = new Uint8Array(buf);
  let eocd = -1;
  for (let i = B.length - 22; i >= Math.max(0, B.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Die ZIP-Datei ist beschädigt (kein Inhaltsverzeichnis).');
  let count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const td = new TextDecoder('utf-8');
  const out: ZipEntry[] = [];
  while (count-- > 0 && dv.getUint32(p, true) === 0x02014b50) {
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const usize = dv.getUint32(p + 24, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const path = td.decode(B.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    if (path.endsWith('/') || path.startsWith('__MACOSX/') || /(^|\/)\._/.test(path)) continue;
    out.push({
      path, size: usize,
      read: async () => {
        const ln = dv.getUint16(local + 26, true), lx = dv.getUint16(local + 28, true);
        const start = local + 30 + ln + lx;
        const data = B.slice(start, start + csize);
        if (method === 0) return data.buffer;
        if (method !== 8) throw new Error(`ZIP-Komprimierung ${method} wird nicht unterstützt.`);
        const ds = new DecompressionStream('deflate-raw');
        return new Response(new Blob([data]).stream().pipeThrough(ds)).arrayBuffer();
      },
    });
  }
  return out;
}
