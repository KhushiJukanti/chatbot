// Data for the chat page's right panel: Today (sleep, meals, mood, practice) and This week.
import { prisma } from "@/lib/db";
import { addDays, isoToDbDate, todayISO } from "@/lib/track/dates";
import { loadSheet } from "@/lib/track/load";

export interface DaySnapshot {
  date: string;
  sleep: { start: string | null; end: string | null; text: string | null } | null;
  meals: number | null; // null = not logged (never 0 by default)
  mood: string | null;
  activities: string[];
  practiceGoals: string[];
}

export interface WeekSnapshot {
  weekStart: string;
  rows: { name: string; total: number; trend: string; badge: boolean }[];
  badges: string[];
}

export async function daySnapshot(childId: string, date = todayISO()): Promise<DaySnapshot> {
  const [logs, child] = await Promise.all([
    prisma.activityLog.findMany({
      where: { childId, eventDate: { gte: isoToDbDate(addDays(date, -1)), lte: isoToDbDate(date) } },
      orderBy: { createdAt: "asc" },
      select: { eventDate: true, sleepStart: true, sleepEnd: true, meals: true, mood: true, activities: true },
    }),
    prisma.child.findUniqueOrThrow({ where: { id: childId }, select: { homePracticeGoals: true } }),
  ]);
  type Row = { eventDate: Date; sleepStart: Date | null; sleepEnd: Date | null; meals: number | null; mood: string | null; activities: string[] };
  const rows = logs as unknown as Row[];
  const today = rows.filter((l) => l.eventDate.toISOString().slice(0, 10) === date);
  // Last night's sleep: the latest log with a sleep time, from yesterday evening or today.
  const sleepLog = [...rows].reverse().find((l) => l.sleepStart || l.sleepEnd);
  const meals = today.filter((l) => l.meals !== null);
  return {
    date,
    sleep: sleepLog
      ? { start: sleepLog.sleepStart?.toISOString() ?? null, end: sleepLog.sleepEnd?.toISOString() ?? null, text: null }
      : null,
    meals: meals.length ? meals.reduce((n, l) => n + (l.meals ?? 0), 0) : null,
    mood: [...today].reverse().find((l) => l.mood)?.mood ?? null,
    activities: [...new Set(today.flatMap((l) => l.activities))].slice(0, 6),
    practiceGoals: child.homePracticeGoals,
  };
}

export async function weekSnapshot(childId: string): Promise<WeekSnapshot> {
  const sheet = await loadSheet(childId);
  return {
    weekStart: sheet.weekStart,
    rows: sheet.rows.filter((r) => r.status !== "suggested").map((r) => ({ name: r.name, total: r.total, trend: r.trend, badge: r.badge !== null })),
    badges: sheet.badges.map((b) => b.name),
  };
}
