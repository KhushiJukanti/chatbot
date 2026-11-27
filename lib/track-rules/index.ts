// "Worth discussing with a CDC" rules. Pure and deterministic. TODO: review all thresholds with a professional.
// These never label or interpret a behaviour; they only say "this came up more lately".
//
// Rules, evaluated for the week starting `weekStart` (Mon–Sun):
//  1. any entry in area `safety`                          (in the 4 weeks ending with this week)
//  2. any entry marked `isLostSkill`                      (in the 4 weeks ending with this week)
//  3. a `want_less` behaviour up ≥ 50 % two weeks in a row (W-2 → W-1 → W), with W-1 and W each ≥ 5
//  4. a new behaviour (no entries in the 4 weeks before this week) seen on ≥ 4 days this week (not want_more)
//  5. intensity `strong` on ≥ 3 different days this week
import { addDays } from "@/lib/track/dates";

export type RuleId = 1 | 2 | 3 | 4 | 5;

export interface RuleEntry {
  /** Grouping key: the tracked behaviour id, or "name:<lowercase text>" for untracked entries. */
  key: string;
  date: string; // YYYY-MM-DD
  area: string;
  count: number;
  intensity: "mild" | "moderate" | "strong" | null;
  isLostSkill: boolean;
}

export interface RuleBehaviour {
  key: string;
  name: string;
  direction: "want_less" | "want_more" | "just_watch" | null;
}

export interface Badge {
  key: string;
  name: string;
  rules: RuleId[];
}

export const LOOKBACK_WEEKS = 4;
export const RISE_RATIO = 1.5;
export const RISE_MIN_PER_WEEK = 5;
export const NEW_MIN_DAYS = 4;
export const STRONG_MIN_DAYS = 3;

const inRange = (d: string, from: string, toExclusive: string) => d >= from && d < toExclusive;

function total(entries: RuleEntry[], from: string, toExclusive: string) {
  return entries.filter((e) => inRange(e.date, from, toExclusive)).reduce((n, e) => n + e.count, 0);
}

function distinctDays(entries: RuleEntry[]) {
  return new Set(entries.map((e) => e.date)).size;
}

export function rulesFor(behaviour: RuleBehaviour, entries: RuleEntry[], weekStart: string): RuleId[] {
  const weekEnd = addDays(weekStart, 7); // exclusive
  const lookbackStart = addDays(weekStart, -7 * (LOOKBACK_WEEKS - 1));
  const recent = entries.filter((e) => inRange(e.date, lookbackStart, weekEnd));
  const thisWeek = entries.filter((e) => inRange(e.date, weekStart, weekEnd));
  const rules: RuleId[] = [];

  if (recent.some((e) => e.area === "safety")) rules.push(1);
  if (recent.some((e) => e.isLostSkill)) rules.push(2);

  if (behaviour.direction === "want_less") {
    const w2 = total(entries, addDays(weekStart, -14), addDays(weekStart, -7));
    const w1 = total(entries, addDays(weekStart, -7), weekStart);
    const w0 = total(entries, weekStart, weekEnd);
    if (w2 > 0 && w1 >= RISE_MIN_PER_WEEK && w0 >= RISE_MIN_PER_WEEK && w1 >= RISE_RATIO * w2 && w0 >= RISE_RATIO * w1) {
      rules.push(3);
    }
  }

  const before = entries.filter((e) => inRange(e.date, addDays(weekStart, -7 * LOOKBACK_WEEKS), weekStart));
  // Skipped for want_more behaviours: a new skill showing up often is good news, not a worry.
  if (behaviour.direction !== "want_more" && before.length === 0 && distinctDays(thisWeek) >= NEW_MIN_DAYS) rules.push(4);

  if (distinctDays(thisWeek.filter((e) => e.intensity === "strong")) >= STRONG_MIN_DAYS) rules.push(5);

  return rules;
}

/** One badge per behaviour that meets at least one rule. */
export function evaluateBadges(behaviours: RuleBehaviour[], entries: RuleEntry[], weekStart: string): Badge[] {
  const byKey = new Map<string, RuleEntry[]>();
  for (const e of entries) byKey.set(e.key, [...(byKey.get(e.key) ?? []), e]);
  return behaviours
    .map((b) => ({ key: b.key, name: b.name, rules: rulesFor(b, byKey.get(b.key) ?? [], weekStart) }))
    .filter((b) => b.rules.length > 0);
}
