/**
 * Spielerprofile aus den SportsCode-Szenen.
 *
 * Es gibt keine fest eingetragenen Spielernamen: Torschützen und Assistgeber
 * werden aus den Labels der Gruppen "TORSCHÜTZE" und "ASSIST" gelesen, die im
 * Label-Window jeder Mannschaft andere Namen enthalten (z. B. "10_Name").
 */
import type { Scene } from './sportscode';

export type GoalType = 'tor' | 'gegentor';

/** Normalisiert einen Gruppennamen für robuste Vergleiche (Groß/klein, ß/ss, Umlaute). */
export const norm = (s: string) =>
  s.toUpperCase().replace(/ß/g, 'SS').replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/[^A-Z0-9]/g, '');

const SCORER_GROUPS = new Set(['TORSCHUETZE', 'TORSCHUETZEN', 'SCHUETZE']);
const ASSIST_GROUPS = new Set(['ASSIST', 'ASSISTGEBER', 'VORLAGE', 'VORLAGENGEBER']);

/** Labels in diesen Gruppen sind keine Spieler, sondern Sonderfälle. */
const NOT_A_PLAYER = new Set(['EIGENTOR']);

export function labelsOf(scene: Scene, match: (normalizedGroup: string) => boolean): string[] {
  const out: string[] = [];
  for (const [g, ls] of Object.entries(scene.labels)) if (match(norm(g))) out.push(...ls);
  return out;
}

export const isScorerGroup = (g: string) => SCORER_GROUPS.has(g);
export const isAssistGroup = (g: string) => ASSIST_GROUPS.has(g);

export function goalType(scene: Scene): GoalType {
  const tg = labelsOf(scene, (g) => g === 'TORGEGENTOR').map(norm);
  if (tg.includes('GEGENTOR')) return 'gegentor';
  if (tg.includes('TOR')) return 'tor';
  return /gegen/i.test(scene.row) ? 'gegentor' : 'tor';
}

export interface PlayerName { label: string; number: string | null; name: string }

/** "10_Okeke" -> Nummer 10, Name "Okeke"; "0_U15" -> Gastspieler; alles andere unverändert. */
export function parsePlayer(label: string): PlayerName {
  const m = /^\s*(\d+)\s*[_\-.\s]\s*(.*)$/.exec(label);
  if (!m) return { label, number: null, name: label.trim() };
  const [, num, rest] = m;
  if (num === '0') return { label, number: null, name: rest ? `${rest} (Gastspieler)` : 'Gastspieler' };
  return { label, number: num, name: rest.trim() };
}

export interface Player extends PlayerName {
  goals: Scene[];
  assists: Scene[];
}

export interface PlayerStats {
  players: Player[];
  ownGoals: Scene[];
  goalsWithoutScorer: Scene[];
  goalsWithoutAssist: Scene[];
  ownGoalLabels: Scene[];
}

export function buildPlayers(scenes: Scene[]): PlayerStats {
  const ownGoals = scenes.filter((s) => goalType(s) === 'tor');
  const map = new Map<string, Player>();
  const get = (label: string) => {
    let p = map.get(label);
    if (!p) { p = { ...parsePlayer(label), goals: [], assists: [] }; map.set(label, p); }
    return p;
  };
  const goalsWithoutScorer: Scene[] = [];
  const goalsWithoutAssist: Scene[] = [];
  const ownGoalLabels: Scene[] = [];
  for (const s of ownGoals) {
    const scorers = [...new Set(labelsOf(s, isScorerGroup))];
    const assists = [...new Set(labelsOf(s, isAssistGroup))];
    const realScorers = scorers.filter((l) => !NOT_A_PLAYER.has(norm(l)));
    if (scorers.some((l) => NOT_A_PLAYER.has(norm(l)))) ownGoalLabels.push(s);
    else if (!realScorers.length) goalsWithoutScorer.push(s);
    if (!assists.length) goalsWithoutAssist.push(s);
    realScorers.forEach((l) => get(l).goals.push(s));
    assists.filter((l) => !NOT_A_PLAYER.has(norm(l))).forEach((l) => get(l).assists.push(s));
  }
  const players = [...map.values()].sort(
    (a, b) => b.goals.length + b.assists.length - (a.goals.length + a.assists.length)
      || b.goals.length - a.goals.length
      || Number(a.number ?? 999) - Number(b.number ?? 999)
      || a.name.localeCompare(b.name, 'de'),
  );
  return { players, ownGoals, goalsWithoutScorer, goalsWithoutAssist, ownGoalLabels };
}

/** Zählt, wie oft jedes Label einer Gruppe in den Szenen vorkommt. */
export function countGroup(scenes: Scene[], match: (normalizedGroup: string) => boolean) {
  const counts = new Map<string, number>();
  let without = 0;
  for (const s of scenes) {
    const ls = [...new Set(labelsOf(s, match))];
    if (!ls.length) without++;
    ls.forEach((l) => counts.set(l, (counts.get(l) ?? 0) + 1));
  }
  return { counts, without };
}

/**
 * Technik im Detail: SportsCode speichert die Ausführung in einer Gruppe, die nach
 * dem Fuß benannt ist ("LINKER FUß": INNENSEITE). Ergebnis z. B. "Linker Fuß · Innenseite".
 */
export function techniqueDetail(scenes: Scene[]) {
  const counts = new Map<string, number>();
  for (const s of scenes) {
    for (const [g, ls] of Object.entries(s.labels)) {
      const n = norm(g);
      if (n !== 'LINKERFUSS' && n !== 'RECHTERFUSS') continue;
      for (const l of new Set(ls)) {
        const key = `${pretty(g)} · ${pretty(l)}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
  }
  return counts;
}

const isFootGroup = (g: string) => { const n = norm(g); return n === 'LINKERFUSS' || n === 'RECHTERFUSS'; };

/** Technik-Schlüssel einer Szene, z. B. ["Linker Fuß · Innenseite"]. */
export const techniquesOf = (s: Scene) =>
  Object.entries(s.labels).filter(([g]) => isFootGroup(g)).flatMap(([g, ls]) => [...new Set(ls)].map((l) => `${pretty(g)} · ${pretty(l)}`));

/** Filter für einen Wert aus techniqueDetail(). */
export const hasTechnique = (key: string) => (s: Scene) => techniquesOf(s).includes(key);

/** Partner: bei Toren die Assistgeber, bei Assists die Torschützen. */
export function partners(scenes: Scene[], match: (g: string) => boolean) {
  const counts = new Map<string, number>();
  for (const s of scenes) {
    for (const l of new Set(labelsOf(s, match))) {
      if (NOT_A_PLAYER.has(norm(l))) continue;
      counts.set(l, (counts.get(l) ?? 0) + 1);
    }
  }
  return counts;
}

const KEEP_UPPER = /^(AGP|MFP|AWP|[A-Z]{1,3}\d*)$/;
const FIX: Record<string, string> = {
  'LINIEN ÜERSPIELT': 'Linien überspielt', 'FREILAUFVER.': 'Freilaufverhalten', 'SPIEL Ü. 3': 'Spiel über Dritten',
  '1.PFOSTEN': '1. Pfosten', '2.PFOSTEN': '2. Pfosten', KEIN: 'kein Druck',
};
/** Lesbare Schreibweise für Labels in Großbuchstaben ("LINKER FUß" -> "Linker Fuß"). */
export function pretty(label: string): string {
  if (FIX[label]) return FIX[label];
  if (/^[\d\s+\-–]+$/.test(label) || KEEP_UPPER.test(label)) return label;
  if (/[a-zäöü]/.test(label)) return label; // schon gemischt geschrieben (ß zählt nicht)
  return label.toLowerCase().replace(/(^|[\s\-/(])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());
}
