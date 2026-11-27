import { z } from "zod";
import { isValidISODate } from "@/lib/track/dates";
import { findBannedWord } from "@/lib/safety/banned-words";
import { langSchema } from "./auth";

export const SESSION_TYPES = [
  "speech", "occupational", "behaviour", "special_education",
  "physio", "group_play", "parent_training", "assessment",
] as const;
export const SESSION_MODES = ["in_person", "online"] as const;
export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const WHEN = ["any", "this_week", "next_week", "weekends"] as const;

export const MAX_RADIUS_KM = 25;
export const DEFAULT_RADIUS_KM = 10;

const isoDate = z.string().refine(isValidISODate, "Use YYYY-MM-DD");
const langCode = z.string().regex(/^[a-z]{2}$/, "Use a 2-letter language code like en, hi, te");
const csv = (item: z.ZodTypeAny) =>
  z.preprocess((v) => (typeof v === "string" ? v.split(",").map((s) => s.trim()).filter(Boolean) : v), z.array(item));

/** Search input shared by the API route, the sessions page and (Phase 4) the MCP tool. */
export const sessionSearchSchema = z
  .object({
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    area: z.string().trim().max(120).optional(),
    radiusKm: z.coerce.number().min(1).max(MAX_RADIUS_KM).default(DEFAULT_RADIUS_KM),
    type: z.enum(SESSION_TYPES).optional(),
    language: langCode.optional(),
    mode: z.enum(SESSION_MODES).optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    days: csv(z.enum(WEEKDAYS)).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(50),
  })
  .refine((v) => (v.lat === undefined) === (v.lng === undefined), "lat and lng go together")
  .refine((v) => !v.from || !v.to || v.from <= v.to, "from must be on or before to");
export type SessionSearch = z.infer<typeof sessionSearchSchema>;

/** The API accepts the spec's short names (`lang`, `radius`) too. */
export function normaliseSearchParams(params: Record<string, string>): Record<string, string> {
  const out = { ...params };
  if (out.lang && !out.language) out.language = out.lang;
  if (out.radius && !out.radiusKm) out.radiusKm = out.radius;
  delete out.lang;
  delete out.radius;
  for (const k of Object.keys(out)) if (out[k] === "") delete out[k];
  return out;
}

// ---------- Admin editor ----------

const phone = z.string().trim().regex(/^[0-9+\-() ]{6,20}$/, "Phone: digits, spaces, + or - only");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm");

export const centreInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().min(2).max(200),
  area: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  phone,
  languages: z.array(langCode).max(10),
  verified: z.boolean(),
  isDemo: z.boolean(),
});

export const sessionInputSchema = z
  .object({
    centreId: z.string().uuid(),
    type: z.enum(SESSION_TYPES),
    title: z.string().trim().min(2).max(120),
    ageMinMonths: z.number().int().min(0).max(216),
    ageMaxMonths: z.number().int().min(0).max(216),
    days: z.array(z.enum(WEEKDAYS)).min(1),
    startTime: time,
    endTime: time,
    mode: z.enum(SESSION_MODES),
    languages: z.array(langCode).max(10),
    feeText: z.string().trim().max(80).nullable().optional(),
    seats: z.number().int().min(0).max(500).nullable().optional(),
    validFrom: isoDate,
    validTo: isoDate,
  })
  .refine((v) => v.ageMinMonths <= v.ageMaxMonths, { message: "Min age must be ≤ max age", path: ["ageMaxMonths"] })
  .refine((v) => v.startTime < v.endTime, { message: "End time must be after start time", path: ["endTime"] })
  .refine((v) => v.validFrom <= v.validTo, { message: "Valid to must be on or after valid from", path: ["validTo"] });

export const tipInputSchema = z.object({
  topic: z.string().trim().min(2).max(40).regex(/^[a-z_]+$/, "Topic: lowercase letters and _ only"),
  lang: langSchema,
  text: z
    .string()
    .trim()
    .min(5)
    .max(300)
    .refine((t) => !findBannedWord(t), "Tips must not use diagnostic words"),
  source: z.string().trim().min(2).max(120),
  isDemo: z.boolean(),
});

export const withId = <T extends z.ZodTypeAny>(schema: T) =>
  z.object({ id: z.string().uuid(), data: schema });
