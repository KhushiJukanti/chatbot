import { z } from "zod";
import { DateTime } from "luxon";
import { prisma } from "@/lib/db";
import { loadSheet } from "@/lib/track/load";
import { addDays, dbDateToISO, isoToDbDate, mondayOf, todayISO, ZONE } from "@/lib/track/dates";
import { assertOwnChild, defineTool } from "../tool";
import { behaviourKey } from "@/lib/track/names";

export const getChildContext = defineTool({
  name: "get_child_context",
  description: "First name, nickname, age in months, home-practice goals and tracked behaviour names for one child.",
  input: { childId: z.string().uuid() },
  async run(ctx, { childId }) {
    const child = await assertOwnChild(ctx, childId);
    const tracked = await prisma.trackedBehaviour.findMany({
      where: { childId, status: { in: ["active", "paused"] } },
      select: { name: true, area: true, direction: true },
      orderBy: { createdAt: "asc" },
    });
    const ageMonths = child.dob
      ? Math.floor(DateTime.now().setZone(ZONE).diff(DateTime.fromJSDate(child.dob), "months").months)
      : null;
    return {
      firstName: child.firstName,
      nickname: child.nickname,
      ageMonths,
      homePracticeGoals: child.homePracticeGoals,
      trackedBehaviours: tracked,
    };
  },
  summarise: (r) => `child context (${(r as { trackedBehaviours: unknown[] }).trackedBehaviours.length} tracked)`,
});

export const getRecentLogs = defineTool({
  name: "get_recent_logs",
  description: "Activity log summaries for the last N days (max 30).",
  input: { childId: z.string().uuid(), days: z.number().int().min(1).max(30).default(14) },
  async run(ctx, { childId, days }) {
    await assertOwnChild(ctx, childId);
    const from = addDays(todayISO(), -(days - 1));
    const logs = await prisma.activityLog.findMany({
      where: { childId, eventDate: { gte: isoToDbDate(from) } },
      select: { eventDate: true, caption: true, tags: true, activities: true, mood: true, meals: true, sleepStart: true, sleepEnd: true },
      orderBy: { eventDate: "asc" },
      take: 100,
    });
    return logs.map((l) => ({
      date: dbDateToISO(l.eventDate),
      caption: l.caption,
      tags: l.tags,
      activities: l.activities,
      mood: l.mood,
      meals: l.meals,
      sleep: l.sleepStart ? { start: l.sleepStart.toISOString(), end: l.sleepEnd?.toISOString() ?? null } : null,
    }));
  },
  summarise: (r) => `${(r as unknown[]).length} logs`,
});

export const getTrackSheet = defineTool({
  name: "get_track_sheet",
  description: "Tracked behaviours with this week's grid, weekly totals, 'worth discussing' badges and positive firsts.",
  input: {
    childId: z.string().uuid(),
    weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    weeks: z.number().int().min(1).max(8).default(2),
  },
  async run(ctx, { childId, weekStart, weeks }) {
    await assertOwnChild(ctx, childId);
    const sheet = await loadSheet(childId, { weekStart: weekStart ? mondayOf(weekStart) : undefined, weeks });
    // Behaviours logged but not tracked, with how many different days in the last 14 they came up.
    const untracked = await prisma.trackEntry.findMany({
      where: { childId, trackedBehaviourId: null, date: { gte: isoToDbDate(addDays(todayISO(), -13)) } },
      select: { behaviour: true, area: true, date: true },
    });
    const byName = new Map<string, { name: string; area: string; days: Set<string> }>();
    for (const e of untracked) {
      const key = behaviourKey(e.behaviour);
      const v = byName.get(key) ?? { name: e.behaviour, area: e.area, days: new Set<string>() };
      v.days.add(dbDateToISO(e.date));
      byName.set(key, v);
    }
    // Only names and counts leave this tool: no database ids.
    return {
      weekStart: sheet.weekStart,
      days: sheet.days,
      today: sheet.today,
      rows: sheet.rows.map((r) => ({
        name: r.name,
        area: r.area,
        direction: r.direction,
        status: r.status,
        tracked: r.behaviourId !== null,
        cells: r.cells.map((c) => c.count),
        strongDays: r.cells.filter((c) => c.strong).length,
        total: r.total,
        trend: r.trend,
        worthDiscussing: r.badge !== null,
      })),
      weeklyTotals: sheet.summaries.map((s) => ({ weekStart: s.weekStart, totals: s.totals.map((t) => ({ name: t.name, total: t.total })) })),
      badges: sheet.badges.map((b) => b.name),
      badgeDetails: sheet.badges.map((b) => ({ name: b.name, rules: b.rules })),
      firsts: sheet.firsts.map((f) => ({ behaviour: f.behaviour, date: f.date })),
      untrackedRecent: [...byName.values()].map((v) => ({ name: v.name, area: v.area, days: v.days.size })),
    };
  },
  summarise: (r) => `sheet ${(r as { weekStart: string }).weekStart}, ${(r as { rows: unknown[] }).rows.length} rows`,
});

export const suggestTrackedBehaviour = defineTool({
  name: "suggest_tracked_behaviour",
  description: "Adds a behaviour as a SUGGESTION only (status 'suggested'); it stays off the sheet until the parent accepts.",
  input: {
    childId: z.string().uuid(),
    name: z.string().trim().min(1).max(60),
    area: z.enum(["sleep", "eating", "communication", "social", "emotions", "repetitive_play", "sensory", "movement", "self_care", "safety"]),
    direction: z.enum(["want_less", "want_more", "just_watch"]),
  },
  async run(ctx, { childId, name, area, direction }) {
    await assertOwnChild(ctx, childId);
    const existing = await prisma.trackedBehaviour.findFirst({
      where: { childId, name: { equals: name, mode: "insensitive" } },
      select: { name: true, status: true },
    });
    if (existing) return { created: false, name: existing.name, status: existing.status };
    const b = await prisma.trackedBehaviour.create({
      data: { childId, name, area, direction, status: "suggested", active: false },
      select: { name: true, status: true },
    });
    return { created: true, ...b };
  },
  summarise: (r) => `suggested: ${(r as { created: boolean }).created}`,
});
