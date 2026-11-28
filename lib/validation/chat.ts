// What the parent is looking at when they chat from the floating panel. Optional, validated, and only
// ever used as defaults: it never bypasses the red-flag screen, ownership checks or MCP tools.
import { z } from "zod";
import { isValidISODate, mondayOf, todayISO } from "@/lib/track/dates";
import { SESSION_MODES, SESSION_TYPES, WHEN } from "./cdc";

const trackContext = z
  .object({
    page: z.literal("track"),
    weekStart: z
      .string()
      .refine(isValidISODate, "Use YYYY-MM-DD")
      .refine((d) => d >= "2000-01-01" && mondayOf(d) <= mondayOf(todayISO()), "Week must not be in the future")
      .transform(mondayOf),
  })
  .strict();

const empty = (v: unknown) => (v === "" || v === null ? undefined : v);

const sessionsContext = z
  .object({
    page: z.literal("sessions"),
    filters: z
      .object({
        area: z.preprocess(empty, z.string().trim().max(120).optional()),
        type: z.preprocess(empty, z.enum(SESSION_TYPES).optional()),
        language: z.preprocess(empty, z.enum(["en", "hi", "te"]).optional()),
        when: z.preprocess(empty, z.enum(WHEN).optional()),
        mode: z.preprocess(empty, z.enum(SESSION_MODES).optional()),
      })
      .strict()
      .default({}),
  })
  .strict();

export const pageContextSchema = z.discriminatedUnion("page", [trackContext, sessionsContext]);
export type PageContext = z.input<typeof pageContextSchema>;
export type ParsedPageContext = z.output<typeof pageContextSchema>;
