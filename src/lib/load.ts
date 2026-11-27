/**
 * Findet die Realm-Datenbank und die Video-Infos in dem, was der Nutzer übergibt:
 * einem per Drag-and-drop gezogenen .SCDatabase-Paket (Ordner), einer Ordnerauswahl,
 * der Datei Realm.realm selbst oder einer ZIP-Datei des Pakets.
 */
import { readZip } from './zip';

export interface VideoInfo {
  folder: string;
  videoJson: unknown;
  streams: { name: string; json: unknown; files: { name: string; size: number }[] }[];
}

export interface LoadedPackage {
  source: string;
  how: string;
  realm: ArrayBuffer;
  realmSize: number;
  videos: VideoInfo[] | null;
  fileCount: number;
  /** Videoclips je Szene: Ordnername unter Videos/ (= ID der Szene) -> Segmentdateien in Abspielreihenfolge. */
  clips: Map<string, VFile[]>;
}

export interface VFile {
  path: string;
  size: number;
  read: () => Promise<ArrayBuffer>;
  /** Die Datei als Blob, ohne sie komplett in den Speicher zu kopieren (falls möglich). */
  blob?: () => Promise<Blob>;
}

const isSegment = (name: string) => /^Segment_\d+\.(mov|mp4|m4v)$/i.test(name);

/** Ordnet die Videodateien im Paket den Szenen zu: Videos/<Szenen-ID>/Stream0000/Segment_00000.mov */
export function collectClips(files: VFile[], prefix = ''): Map<string, VFile[]> {
  const byFolder = new Map<string, { stream: string; name: string; f: VFile }[]>();
  for (const f of files) {
    if (!f.path.startsWith(prefix) || f.size === -1) continue;
    const rel = f.path.slice(prefix.length).split('/');
    if (rel[0] !== 'Videos' || rel.length !== 4 || !isSegment(rel[3])) continue;
    const list = byFolder.get(rel[1]) ?? [];
    list.push({ stream: rel[2], name: rel[3], f });
    byFolder.set(rel[1], list);
  }
  const clips = new Map<string, VFile[]>();
  for (const [folder, list] of byFolder) {
    // Nur ein Stream (Kamera) – der erste, meist Stream0000
    const stream = [...new Set(list.map((x) => x.stream))].sort()[0];
    clips.set(folder, list.filter((x) => x.stream === stream).sort((a, b) => a.name.localeCompare(b.name)).map((x) => x.f));
  }
  return clips;
}

const isRealm = (p: string) => /(^|\/)Realm\.realm$/.test(p);

async function fromVFiles(files: VFile[], source: string, how: string): Promise<LoadedPackage> {
  const candidates = files.filter((f) => isRealm(f.path));
  const realmFile = candidates.find((f) => /Database\/Realm\.realm$/.test(f.path)) ?? candidates[0];
  if (!realmFile) {
    throw new Error('Im Paket wurde keine Datei „Database/Realm.realm“ gefunden. Ist es wirklich ein .SCDatabase-Paket aus SportsCode?');
  }
  const prefix = realmFile.path.replace(/Database\/Realm\.realm$/, '').replace(/Realm\.realm$/, '');
  const videos = new Map<string, VideoInfo>();
  const jsonReads: Promise<void>[] = [];
  for (const f of files) {
    if (!f.path.startsWith(prefix)) continue;
    const rel = f.path.slice(prefix.length).split('/');
    if (rel[0] !== 'Videos' || rel.length < 3) continue;
    const folder = rel[1];
    const v = videos.get(folder) ?? { folder, videoJson: null, streams: [] };
    videos.set(folder, v);
    const parseJson = async () => { try { return JSON.parse(new TextDecoder().decode(await f.read())); } catch { return '(nicht lesbar)'; } };
    if (rel.length === 3 && rel[2] === 'video.json') jsonReads.push(parseJson().then((j) => { v.videoJson = j; }));
    if (rel.length === 4) {
      let s = v.streams.find((x) => x.name === rel[2]);
      if (!s) { s = { name: rel[2], json: null, files: [] }; v.streams.push(s); }
      const stream = s;
      if (rel[3] === 'stream.json') jsonReads.push(parseJson().then((j) => { stream.json = j; }));
      else stream.files.push({ name: rel[3], size: f.size });
    }
  }
  await Promise.all(jsonReads);
  let realm: ArrayBuffer;
  try {
    realm = await realmFile.read();
  } catch {
    throw new Error('Der Browser konnte die Datenbank im Paket nicht öffnen. Bitte über „Paket als Ordner auswählen“ laden oder im Finder „Paketinhalt zeigen“ → Database → Realm.realm über den zweiten Knopf wählen.');
  }
  return {
    source, how, realm, realmSize: realm.byteLength,
    videos: [...videos.values()].sort((a, b) => a.folder.localeCompare(b.folder)), fileCount: files.length,
    clips: collectClips(files, prefix),
  };
}

/* ---- Drag-and-drop (Ordner) ---- */
type Entry = FileSystemEntry;

/**
 * Dateien und Ordner, die beim Durchlaufen übersprungen werden. Realm legt in
 * "Realm.realm.management" Named Pipes (FIFOs) und eine Lock-Datei an. Safari
 * bricht beim Öffnen solcher Einträge mit "A URI supplied to the API was
 * malformed …" ab, und gebraucht werden sie ohnehin nicht.
 */
export const skipEntry = (name: string, isDir: boolean) =>
  name.startsWith('.') || (isDir && name.endsWith('.management')) || (!isDir && (name.endsWith('.lock') || name.endsWith('.mx')));

const fileOf = (fe: FileSystemFileEntry) => new Promise<File>((res, rej) => fe.file(res, rej));

export async function walk(entry: Entry, base: string, out: VFile[]): Promise<void> {
  if (entry.isFile) {
    if (skipEntry(entry.name, false)) return;
    const fe = entry as FileSystemFileEntry;
    const path = base + entry.name;
    try {
      const file = await fileOf(fe);
      out.push({ path, size: file.size, read: () => file.arrayBuffer(), blob: async () => file });
    } catch {
      // Eine einzelne unlesbare Datei soll nicht das ganze Paket blockieren.
      out.push({ path, size: -1, read: () => Promise.reject(new Error(`Die Datei „${path}“ konnte der Browser nicht öffnen.`)) });
    }
    return;
  }
  if (skipEntry(entry.name, true)) return;
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  for (;;) {
    const batch = await new Promise<Entry[]>((res, rej) => reader.readEntries(res, rej));
    if (!batch.length) break;
    for (const e of batch) await walk(e, base + entry.name + '/', out);
  }
}

export async function fromDataTransfer(dt: DataTransfer): Promise<LoadedPackage> {
  const entries = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter((e): e is Entry => !!e);
  const dir = entries.find((e) => e.isDirectory);
  if (dir) {
    const files: VFile[] = [];
    await walk(dir, '', files);
    return fromVFiles(files, dir.name, 'Paket per Drag-and-drop');
  }
  const file = dt.files[0];
  if (!file) throw new Error('Es wurde nichts Lesbares abgelegt.');
  return fromSingleFile(file);
}

/* ---- Ordnerauswahl (webkitdirectory) ---- */
export async function fromFileList(list: FileList): Promise<LoadedPackage> {
  const arr = [...list];
  if (arr.length === 1 && !arr[0].webkitRelativePath) return fromSingleFile(arr[0]);
  const files: VFile[] = arr
    .filter((f) => !(f.webkitRelativePath || f.name).split('/').some((part, i, all) => skipEntry(part, i < all.length - 1)))
    .map((f) => ({ path: f.webkitRelativePath || f.name, size: f.size, read: () => f.arrayBuffer(), blob: async () => f }));
  const top = (arr[0]?.webkitRelativePath || '').split('/')[0];
  return fromVFiles(files, top || 'Ordner', 'Ordnerauswahl');
}

/* ---- Einzelne Datei: Realm.realm oder ZIP ---- */
export async function fromSingleFile(file: File): Promise<LoadedPackage> {
  const head = new Uint8Array(await file.slice(0, 24).arrayBuffer());
  const isZip = head[0] === 0x50 && head[1] === 0x4b;
  if (isZip) {
    const entries = await readZip(await file.arrayBuffer());
    const files: VFile[] = entries.map((e) => ({ path: e.path, size: e.size, read: e.read }));
    return fromVFiles(files, file.name.replace(/\.zip$/i, ''), 'ZIP-Datei');
  }
  const mn = String.fromCharCode(head[16], head[17], head[18], head[19]);
  if (mn !== 'T-DB') {
    throw new Error(`„${file.name}“ ist weder ein SportsCode-Paket noch Realm.realm noch eine ZIP-Datei.`);
  }
  const realm = await file.arrayBuffer();
  return { source: file.name, how: 'Einzelne Datei Realm.realm (ohne Videoordner)', realm, realmSize: realm.byteLength, videos: null, fileCount: 1, clips: new Map() };
}
