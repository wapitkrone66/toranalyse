import { describe, expect, it } from 'vitest';
import { skipEntry, walk, type VFile } from '../src/lib/load';

// Nachbau der Browser-Einträge, wie sie beim Hineinziehen eines Pakets entstehen.
type Node = { name: string; children?: Node[]; broken?: boolean; size?: number };

function entry(n: Node): FileSystemEntry {
  if (n.children) {
    const kids = n.children.map(entry);
    let done = false;
    return {
      name: n.name, isFile: false, isDirectory: true,
      createReader: () => ({ readEntries: (ok: (e: FileSystemEntry[]) => void) => { ok(done ? [] : kids); done = true; } }),
    } as unknown as FileSystemEntry;
  }
  return {
    name: n.name, isFile: true, isDirectory: false,
    file: (ok: (f: File) => void, fail: (e: Error) => void) => {
      if (n.broken) fail(new Error('A URI supplied to the API was malformed'));
      else ok(new File([new Uint8Array(n.size ?? 4)], n.name));
    },
  } as unknown as FileSystemEntry;
}

describe('Paket per Drag-and-drop', () => {
  it('überspringt Realm-Verwaltungsdateien (Named Pipes, Lock) statt abzubrechen', async () => {
    const pkg: Node = {
      name: 'Tore.SCDatabase', children: [
        { name: 'Database', children: [
          { name: 'Realm.realm', size: 100 },
          { name: 'Realm.realm.lock', broken: true },
          { name: 'Realm.realm.management', children: [{ name: 'access_control.control.mx', broken: true }] },
        ] },
        { name: 'Videos', children: [{ name: 'ABC', children: [{ name: 'video.json' }, { name: 'Stream0000', children: [{ name: 'Segment_00000.mov', broken: true }] }] }] },
        { name: '.DS_Store' },
      ],
    };
    const out: VFile[] = [];
    await walk(entry(pkg), '', out);
    const paths = out.map((f) => f.path);
    expect(paths).toContain('Tore.SCDatabase/Database/Realm.realm');
    expect(paths.some((p) => p.includes('.management') || p.endsWith('.lock') || p.endsWith('.DS_Store'))).toBe(false);
    // eine unlesbare Videodatei blockiert nichts, sie wird nur als unlesbar markiert
    expect(out.find((f) => f.path.endsWith('.mov'))?.size).toBe(-1);
  });

  it('erkennt zu überspringende Einträge', () => {
    expect(skipEntry('Realm.realm.management', true)).toBe(true);
    expect(skipEntry('Realm.realm.lock', false)).toBe(true);
    expect(skipEntry('Realm.realm', false)).toBe(false);
    expect(skipEntry('Database', true)).toBe(false);
  });
});

describe('collectClips', () => {
  it('ordnet Segmentdateien der Szenen-ID zu und ignoriert Metadaten', async () => {
    const { collectClips } = await import('../src/lib/load');
    const f = (path: string, size = 10) => ({ path, size, read: async () => new ArrayBuffer(0) });
    const clips = collectClips([
      f('P/Videos/AAA/Stream0000/Segment_00001.mov'),
      f('P/Videos/AAA/Stream0000/Segment_00000.mov'),
      f('P/Videos/AAA/Stream0000/stream.json'),
      f('P/Videos/AAA/video.json'),
      f('P/Videos/BBB/Stream0000/Segment_00000.mov', -1),
      f('P/Database/Realm.realm'),
    ], 'P/');
    expect([...clips.keys()]).toEqual(['AAA']);
    expect(clips.get('AAA')!.map((x) => x.path.split('/').pop())).toEqual(['Segment_00000.mov', 'Segment_00001.mov']);
  });
});
