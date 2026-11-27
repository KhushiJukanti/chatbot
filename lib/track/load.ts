// DB access for the track sheet. Every query is scoped to the logged-in parent.
import { prisma } from "@/lib/db";
import { LOOKBACK_WEEKS } from "@/lib/track-rules";
import { addDays, dbDateToISO, isoToDbDate, mondayOf, todayISO } from "./dates";
import { buildSheet, type BehaviourRow, type EntryRow, type Sheet } from "./sheet";

export async function ownedChild(parentId: string, childId: string) {
  return prisma.child.findFirst({
    where: { id: childId, parentId },
    select: { id: true, firstName: true, nickname: true, dob: true },
  });
}

export const entrySelect = {
  id: true,
  trackedBehaviourId: true,
  behaviour: true,
  area: true,
  date: true,
  timeOfDay: true,
  count: true,
  intensity: true,
  durationMin: true,
  before: true,
  after: true,
  isNewSkill: true,
  isLostSkill: true,
} as const;

type DbEntry = Omit<EntryRow, "date"> & { date: Date };
export const toEntryRow = (e: DbEntry): EntryRow => ({ ...e, date: dbDateToISO(e.date) });

/** Loads behaviours and entries for a child (already checked to belong to the parent) and builds the sheet. */
export async function loadSheet(childId: string, opts: { weekStart?: string; weeks?: number; today?: string } = {}): Promise<Sheet> {
  const today = opts.today ?? todayISO();
  const weekStart = mondayOf(opts.weekStart ?? today);
  const weeks = Math.min(Math.max(opts.weeks ?? 1, 1), 8);
  const from = addDays(weekStart, -7 * Math.max(LOOKBACK_WEEKS, weeks));
  const to = addDays(weekStart, 7);

  const [behaviours, entries] = await Promise.all([
    prisma.trackedBehaviour.findMany({
      where: { childId },
      select: { id: true, name: true, nameLocal: true, area: true, direction: true, status: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.trackEntry.findMany({
      where: { childId, date: { gte: isoToDbDate(from), lt: isoToDbDate(to) } },
      select: entrySelect,
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  return buildSheet({
    behaviours: behaviours as BehaviourRow[],
    entries: entries.map(toEntryRow),
    weekStart,
    today,
    weeks,
  });
}
