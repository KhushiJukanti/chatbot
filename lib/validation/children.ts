import { z } from "zod";
import { DateTime } from "luxon";

export const ZONE = "Asia/Kolkata";

const dob = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .refine((s) => DateTime.fromISO(s, { zone: ZONE }).isValid, "Invalid date")
  .refine(
    (s) => DateTime.fromISO(s, { zone: ZONE }) <= DateTime.now().setZone(ZONE).endOf("day"),
    "Date of birth cannot be in the future",
  );

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) => (s === "" ? null : s))
    .nullable()
    .optional();

export const createChildSchema = z.object({
  firstName: z.string().trim().min(1).max(40),
  nickname: optionalText(40),
  dob: dob.nullable().optional().or(z.literal("").transform(() => null)),
});

export const updateChildSchema = z.object({
  id: z.string().uuid(),
  firstName: z.string().trim().min(1).max(40).optional(),
  nickname: optionalText(40),
  dob: dob.nullable().optional(),
  homePracticeGoals: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
});

/** "YYYY-MM-DD" → a UTC-midnight Date, which Prisma stores unchanged in a DATE column. */
export function toDateOnly(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}
