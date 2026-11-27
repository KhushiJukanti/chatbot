import { z } from "zod";

export const LANGS = ["en", "hi", "hinglish", "te"] as const;
export const langSchema = z.enum(LANGS);
export type Lang = z.infer<typeof langSchema>;

const email = z.string().trim().toLowerCase().email().max(254);

// bcrypt only uses the first 72 bytes, so cap the length to avoid silent truncation.
const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .refine((p) => new TextEncoder().encode(p).length <= 72, "Password is too long");

export const signupSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email,
  password,
  language: langSchema,
  consent: z.literal(true, { errorMap: () => ({ message: "Consent is required" }) }),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(200),
});

export const updateMeSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    preferredLang: langSchema.optional(),
    area: z.string().trim().max(120).nullable().optional(),
    lat: z.number().min(-90).max(90).nullable().optional(),
    lng: z.number().min(-180).max(180).nullable().optional(),
  })
  .strict()
  .refine((v) => (v.lat === undefined) === (v.lng === undefined), "lat and lng go together");

export const deleteMeSchema = z.object({ confirm: z.literal(true) });
