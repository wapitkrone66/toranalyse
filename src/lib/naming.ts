import type { Scene } from './sportscode';

/**
 * Name eines Pakets für den Vergleich, aus den Videopfaden gelesen, z. B.
 * ".../U16 26:27/1_Ligaspiel/..." -> "U16 26/27". Sonst der Paketname.
 */
export function packageName(scenes: Scene[], source: string): string {
  const votes = new Map<string, number>();
  for (const s of scenes) {
    const m = /\b(U\d{2})[\s_-]+(\d{2})\s*[:/_-]\s*(\d{2})\b/i.exec(s.path || '');
    if (m) { const k = `${m[1].toUpperCase()} ${m[2]}/${m[3]}`; votes.set(k, (votes.get(k) ?? 0) + 1); }
  }
  const best = [...votes].sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : source.replace(/\.SCDatabase$/i, '').replace(/\.zip$/i, '') || 'Paket';
}
