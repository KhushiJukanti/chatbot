import { z } from "zod";
import { isValidISODate, todayISO } from "@/lib/track/dates";

export const AREAS = [
  "sleep", "eating", "communication", "social", "emotions",
  "repetitive_play", "sensory", "movement", "self_care", "safety",
] as const;
export const DIRECTIONS = ["want_less", "want_more", "just_watch"] as const;
export const TIMES = ["morning", "afternoon", "evening", "night"] as const;
export const INTENSITIES = ["mild", "moderate", "strong"] as const;

const area = z.enum(AREAS, { errorMap: () => ({ message: "Unknown area" }) });
const direction = z.enum(DIRECTIONS);

const pastOrToday = z
  .string()
  .refine(isValidISODate, "Use YYYY-MM-DD")
  .refine((d) => d <= todayISO(), "Date cannot be in the future")
  .refine((d) => d >= "2000-01-01", "Date is too far back");

const text = (max: number) =>
  z.string().trim().max(max).transform((s) => (s === "" ? null : s)).nullable().optional();

export const behaviourName = z.string().trim().min(1).max(60);

export const createBehaviourSchema = z.object({
  childId: z.string().uuid(),
  name: behaviourName,
  nameLocal: text(60),
  area,
  direction,
});

export const updateBehaviourSchema = z
  .object({
    id: z.string().uuid(),
    name: behaviourName.optional(),
    nameLocal: text(60),
    area: area.optional(),
    direction: direction.optional(),
    status: z.enum(["active", "paused"]).optional(),
  })
  .strict();

const entryFields = {
  date: pastOrToday,
  timeOfDay: z.enum(TIMES).nullable().optional(),
  count: z.number().int().min(1, "Count must be 1–50").max(50, "Count must be 1–50"),
  intensity: z.enum(INTENSITIES).nullable().optional(),
  durationMin: z.number().int().min(1).max(600).nullable().optional(),
  before: text(200),
  after: text(200),
  setting: text(100),
  behaviourText: text(120),
  isNewSkill: z.boolean(),
  isLostSkill: z.boolean(),
};

export const createEntrySchema = z
  .object({
    childId: z.string().uuid(),
    clientMessageId: z.string().uuid(),
    trackedBehaviourId: z.string().uuid().optional(),
    newBehaviour: z.object({ name: behaviourName, area, direction }).optional(),
    ...entryFields,
    count: entryFields.count.default(1),
    isNewSkill: entryFields.isNewSkill.default(false),
    isLostSkill: entryFields.isLostSkill.default(false),
  })
  .strict()
  .refine((v) => (v.trackedBehaviourId ? 1 : 0) + (v.newBehaviour ? 1 : 0) === 1, {
    message: "Pick a behaviour or add a new one",
    path: ["trackedBehaviourId"],
  });

export const updateEntrySchema = z
  .object({
    id: z.string().uuid(),
    date: entryFields.date.optional(),
    timeOfDay: entryFields.timeOfDay,
    count: entryFields.count.optional(),
    intensity: entryFields.intensity,
    durationMin: entryFields.durationMin,
    before: entryFields.before,
    after: entryFields.after,
    setting: entryFields.setting,
    behaviourText: entryFields.behaviourText,
    isNewSkill: entryFields.isNewSkill.optional(),
    isLostSkill: entryFields.isLostSkill.optional(),
  })
  .strict();

export const sheetQuerySchema = z.object({
  childId: z.string().uuid(),
  weekStart: z.string().refine(isValidISODate, "Use YYYY-MM-DD").optional(),
  weeks: z.coerce.number().int().min(1).max(8).default(1),
});

export const exportQuerySchema = z.object({
  childId: z.string().uuid(),
  weeks: z.coerce.number().int().refine((n) => n === 2 || n === 4, "weeks must be 2 or 4").default(2),
});

export const idQuerySchema = z.object({ id: z.string().uuid() });
