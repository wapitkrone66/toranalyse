/**
 * Fügt die Clips ausgewählter Szenen zu EINER Videodatei (MP4, H.264) zusammen – komplett im Browser.
 *
 * Die SportsCode-Clips sind unterschiedlich (25 oder 30 Bilder/s, mit und ohne Ton), deshalb wird
 * jedes Bild neu kodiert (WebCodecs über mediabunny): einheitlich 1920×1080, 25 Bilder/s, ohne Ton.
 * Optional steht unten links eine Einblendung mit Nummer und Titel der Szene.
 */
import {
  ALL_FORMATS, BlobSource, BufferTarget, CanvasSink, CanvasSource, Input, Mp4OutputFormat, Output,
  QUALITY_HIGH, canEncodeVideo,
} from 'mediabunny';
import type { VFile } from './load';

export interface ExportItem { files: VFile[]; title: string; sub?: string }
export interface ExportOpts {
  overlay: boolean;
  onProgress: (done: number, text: string) => void;
  signal: AbortSignal;
}

const W = 1920, H = 1080, FPS = 25;

export function videoExportSupported() {
  return typeof window !== 'undefined' && 'VideoEncoder' in window && 'VideoDecoder' in window;
}

async function toBlob(f: VFile) {
  return f.blob ? f.blob() : new Blob([await f.read()]);
}

function drawOverlay(ctx: CanvasRenderingContext2D, n: string, title: string, sub?: string) {
  const pad = 28, x = 40, y = H - 40;
  ctx.save();
  ctx.font = '600 40px "Helvetica Neue", Arial, sans-serif';
  const tW = ctx.measureText(title).width;
  ctx.font = '700 40px "Helvetica Neue", Arial, sans-serif';
  const nW = ctx.measureText(n).width;
  ctx.font = '400 30px "Helvetica Neue", Arial, sans-serif';
  const sW = sub ? ctx.measureText(sub).width : 0;
  const boxH = sub ? 120 : 76;
  const boxW = Math.max(nW + 24 + tW, sW) + pad * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.78)';
  ctx.fillRect(x, y - boxH, boxW, boxH);
  ctx.fillStyle = '#FDE100';
  ctx.fillRect(x, y - boxH, 8, boxH);
  ctx.textBaseline = 'alphabetic';
  const line1 = y - boxH + 54;
  ctx.font = '700 40px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(n, x + pad, line1);
  ctx.fillStyle = '#fff';
  ctx.font = '600 40px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(title, x + pad + nW + 24, line1);
  if (sub) {
    ctx.fillStyle = '#ccc';
    ctx.font = '400 30px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(sub, x + pad, line1 + 44);
  }
  ctx.restore();
}

/** Liefert die fertige MP4-Datei. Fortschritt: done = 0 … 1. */
export async function exportScenes(items: ExportItem[], { overlay, onProgress, signal }: ExportOpts): Promise<Blob> {
  if (!videoExportSupported()) throw new Error('Dieser Browser kann keine Videos erzeugen. Bitte aktuelles Chrome, Edge oder Safari verwenden.');
  if (!(await canEncodeVideo('avc', { width: W, height: H }))) {
    throw new Error('Dieser Browser kann kein H.264-Video erzeugen. Bitte aktuelles Chrome, Edge oder Safari verwenden.');
  }

  // Erst alle Clips öffnen, um die Gesamtlänge für den Fortschritt zu kennen.
  onProgress(0, 'Clips werden gelesen …');
  const clips: { item: ExportItem; parts: { input: Input; start: number; end: number }[] }[] = [];
  let total = 0;
  for (const item of items) {
    const parts = [];
    for (const f of item.files) {
      const input = new Input({ source: new BlobSource(await toBlob(f)), formats: ALL_FORMATS });
      const track = await input.getPrimaryVideoTrack();
      if (!track) continue;
      const start = await track.getFirstTimestamp();
      const end = await track.computeDuration();
      parts.push({ input, start, end });
      total += Math.max(0, end - start);
    }
    clips.push({ item, parts });
  }
  if (total <= 0) throw new Error('In den ausgewählten Szenen wurde kein Video gefunden.');

  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: 'avc', bitrate: QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: FPS });
  await output.start();

  let t = 0; // Zeit im fertigen Video
  try {
    for (let ci = 0; ci < clips.length; ci++) {
      const { item, parts } = clips[ci];
      const n = `${ci + 1}/${clips.length}`;
      for (const { input, start, end } of parts) {
        const track = (await input.getPrimaryVideoTrack())!;
        const sink = new CanvasSink(track, { width: W, height: H, fit: 'contain', poolSize: 2 });
        // Feste 25 Bilder/s: zu jedem Zeitpunkt das passende Bild des Clips
        const stamps = function* () { for (let s = start; s < end - 1e-6; s += 1 / FPS) yield s; };
        for await (const frame of sink.canvasesAtTimestamps(stamps())) {
          if (signal.aborted) throw new DOMException('Abgebrochen', 'AbortError');
          ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
          if (frame) ctx.drawImage(frame.canvas, 0, 0);
          if (overlay) drawOverlay(ctx, n, item.title, item.sub);
          await source.add(t, 1 / FPS);
          t += 1 / FPS;
          onProgress(Math.min(0.99, t / total), `Szene ${n} wird verarbeitet …`);
        }
      }
    }
    onProgress(0.99, 'Datei wird fertiggestellt …');
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  } finally {
    for (const c of clips) for (const p of c.parts) (p.input as { dispose?: () => void }).dispose?.();
  }
  const buf = (output.target as BufferTarget).buffer!;
  onProgress(1, 'Fertig');
  return new Blob([buf], { type: 'video/mp4' });
}
