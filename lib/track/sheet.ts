// Builds the weekly track sheet from plain rows. Pure: no DB, no clock (pass `today`).
import { evaluateBadges, type Badge, type RuleBehaviour, type RuleEntry } from "@/lib/track-rules";
import { addDays, daysBetween, mondayOf, weekDays } from "./dates";

export type Area =
  | "sleep" | "eating" | "communication" | "social" | "emotions"
  | "repetitive_play" | "sensory" | "movement" | "self_care" | "safety";
export type Direction = "want_less" | "want_more" | "just_watch";
export type Intensity = "mild" | "moderate" | "strong";
export type TimeOfDay = "morning" | "afternoon" | "evening" | "night";
export type Trend = "fewer" | "same" | "more" | "new" | "none";

export interface BehaviourRow {
  id: string;
  name: string;
  nameLocal: string | null;
  area: Area;
  direction: Direction;
  status: "active" | "suggested" | "paused";
}

export interface EntryRow {
  id: string;
  trackedBehaviourId: string | null;
  behaviour: string;
  area: Area;
  date: string;
  timeOfDay: TimeOfDay | null;
  count: number;
  intensity: Intensity | null;
  durationMin: number | null;
  before: string | null;
  after: string | null;
  isNewSkill: boolean;
  isLostSkill: boolean;
}

export interface SheetRow {
  key: string;
  behaviourId: string | null;
  name: string;
  nameLocal: string | null;
  area: Area;
  direction: Direction | null;
  status: BehaviourRow["status"];
  cells: { date: string; count: number; strong: boolean }[];
  total: number;
  trend: Trend;
  badge: Badge | null;
}

export interface WeekSummary {
  weekStart: string;
  totals: { key: string; name: string; total: number }[];
}

export interface Sheet {
  weekStart: string;
  days: string[];
  today: string;
  isCurrentWeek: boolean;
  rows: SheetRow[];
  entries: EntryRow[]; // entries in the shown week, for Day details
  firsts: EntryRow[]; // positive firsts in the 4 weeks ending with the shown week
  badges: Badge[];
  summaries: WeekSummary[]; // `weeks` weekly totals, oldest first, ending with the shown week
}

export const entryKey = (e: Pick<EntryRow, "trackedBehaviourId" | "behaviour">) =>
  e.trackedBehaviourId ?? `name:${e.behaviour.trim().toLowerCase()}`;

const sum = (es: EntryRow[]) => es.reduce((n, e) => n + e.count, 0);

export function trendFor(thisWeek: number, lastWeek: number): Trend {
  if (thisWeek === 0 && lastWeek === 0) return "none";
  if (lastWeek === 0) return "new";
  if (thisWeek < lastWeek) return "fewer";
  if (thisWeek > lastWeek) return "more";
  return "same";
}

export function buildSheet(input: {
  behaviours: BehaviourRow[];
  entries: EntryRow[]; // should cover at least 4 weeks before weekStart through the end of the week
  weekStart: string;
  today: string;
  weeks?: number;
}): Sheet {
  const weekStart = mondayOf(input.weekStart);
  const days = weekDays(weekStart);
  const weekEnd = addDays(weekStart, 7);
  const lastWeekStart = addDays(weekStart, -7);
  const isCurrentWeek = input.today >= weekStart && input.today < weekEnd;
  // For the current week, compare with last week only up to the same weekday, so a half-week isn't "fewer".
  const cutoff = isCurrentWeek ? daysBetween(weekStart, input.today) + 1 : 7;

  const inWeek = (e: EntryRow) => e.date >= weekStart && e.date < weekEnd;

  const rowDefs: { key: string; b: BehaviourRow | null; sample: EntryRow | null }[] = input.behaviours
    .filter((b) => b.status !== "suggested")
    .map((b) => ({ key: b.id, b, sample: null }));
  const known = new Set(rowDefs.map((r) => r.key));
  for (const e of input.entries) {
    const key = entryKey(e);
    if (!known.has(key) && inWeek(e)) {
      known.add(key);
      rowDefs.push({ key, b: null, sample: e });
    }
  }

  const ruleBehaviours: RuleBehaviour[] = rowDefs.map((r) => ({
    key: r.key,
    name: r.b?.name ?? r.sample!.behaviour,
    direction: r.b?.direction ?? null,
  }));
  const ruleEntries: RuleEntry[] = input.entries.map((e) => ({
    key: entryKey(e),
    date: e.date,
    area: e.area,
    count: e.count,
    intensity: e.intensity,
    isLostSkill: e.isLostSkill,
  }));
  const badges = evaluateBadges(ruleBehaviours, ruleEntries, weekStart);

  const rows: SheetRow[] = rowDefs.map(({ key, b, sample }) => {
    const mine = input.entries.filter((e) => entryKey(e) === key);
    const cells = days.map((date) => {
      const day = mine.filter((e) => e.date === date);
      return { date, count: sum(day), strong: day.some((e) => e.intensity === "strong") };
    });
    const thisCmp = sum(mine.filter((e) => e.date >= weekStart && e.date < addDays(weekStart, cutoff)));
    const lastCmp = sum(mine.filter((e) => e.date >= lastWeekStart && e.date < addDays(lastWeekStart, cutoff)));
    return {
      key,
      behaviourId: b?.id ?? null,
      name: b?.name ?? sample!.behaviour,
      nameLocal: b?.nameLocal ?? null,
      area: b?.area ?? sample!.area,
      direction: b?.direction ?? null,
      status: b?.status ?? "active",
      cells,
      total: cells.reduce((n, c) => n + c.count, 0),
      trend: trendFor(thisCmp, lastCmp),
      badge: badges.find((x) => x.key === key) ?? null,
    };
  });

  const firstsFrom = addDays(weekStart, -21);
  const firsts = input.entries
    .filter((e) => e.isNewSkill && e.date >= firstsFrom && e.date < weekEnd)
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const weeks = Math.min(Math.max(input.weeks ?? 1, 1), 8);
  const summaries: WeekSummary[] = Array.from({ length: weeks }, (_, i) => {
    const ws = addDays(weekStart, -7 * (weeks - 1 - i));
    const we = addDays(ws, 7);
    return {
      weekStart: ws,
      totals: rowDefs.map((r, j) => ({
        key: r.key,
        name: rows[j]!.name,
        total: sum(input.entries.filter((e) => entryKey(e) === r.key && e.date >= ws && e.date < we)),
      })),
    };
  });

  return {
    weekStart,
    days,
    today: input.today,
    isCurrentWeek,
    rows,
    entries: input.entries.filter(inWeek).sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? -1 : 1)),
    firsts,
    badges,
    summaries,
  };
}
