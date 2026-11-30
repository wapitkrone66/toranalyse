/**
 * Basis-Statistiken für Tore oder Gegentore: Spielphase, Ballbesitzzeit usw.
 * Alles wird über die Gruppennamen des Label-Windows gelesen, nicht über feste Labels.
 */
import type { Scene } from './sportscode';
import { goalType, labelsOf, norm, type GoalType } from './players';

export const scenesOf = (scenes: Scene[], side: GoalType) => scenes.filter((s) => goalType(s) === side);

export type Phase = 'Ballbesitz' | 'Umschaltspiel' | 'Standard';

/** Gruppen, die eine Spielphase anzeigen (normalisierte Gruppennamen). */
const PHASE_GROUPS: Record<Phase, string[]> = {
  Ballbesitz: ['BALLBESITZ', 'SPIELAUFBAU', 'SPIELEROEFFNUNG'],
  Umschaltspiel: ['UMSCHALTEN', 'BALLGEWINN'],
  Standard: ['STANDARD', 'ECKE', 'FREISTOSS', 'EINWURF', 'ELFMETER'],
};
/** Die Gruppe, deren Labels die Unterphase angeben (z. B. Umschalten → Gegenpressing). */
export const PHASE_MAIN: Record<Phase, string> = { Ballbesitz: 'BALLBESITZ', Umschaltspiel: 'UMSCHALTEN', Standard: 'STANDARD' };

export const PHASES = Object.keys(PHASE_GROUPS) as Phase[];

export function phaseOf(s: Scene): Phase | null {
  for (const p of PHASES) if (labelsOf(s, (g) => PHASE_GROUPS[p].includes(g)).length) return p;
  return null;
}

/** Unterphasen je Phase, z. B. Ballbesitz → Spielaufbau 3, Spieleröffnung 1. */
export function subPhases(scenes: Scene[], phase: Phase) {
  const counts = new Map<string, number>();
  for (const s of scenes) {
    if (phaseOf(s) !== phase) continue;
    for (const l of new Set(labelsOf(s, (g) => g === PHASE_MAIN[phase]))) counts.set(l, (counts.get(l) ?? 0) + 1);
  }
  return counts;
}

/** Spielminuten-Label ("10-15", "45+", "90+") in 15-Minuten-Abschnitte zusammenfassen. */
export function minuteBucket(label: string): string | null {
  const m = /^\s*(\d+)/.exec(label);
  if (!m) return null;
  const start = Number(m[1]);
  const plus = /\+\s*$/.test(label);
  const from = plus ? Math.max(0, start - 15) : Math.floor(start / 15) * 15;
  const to = from + 15;
  return `${from}–${to}${to === 45 || to === 90 ? '+' : ''}`;
}

export function countBy(scenes: Scene[], key: (s: Scene) => string | null) {
  const counts = new Map<string, number>();
  let without = 0;
  for (const s of scenes) {
    const k = key(s);
    if (k === null) without++;
    else counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return { counts, without };
}

export const firstLabel = (s: Scene, group: string) => labelsOf(s, (g) => g === norm(group))[0] ?? null;
