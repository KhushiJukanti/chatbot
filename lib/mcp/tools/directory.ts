import { z } from "zod";
import { prisma } from "@/lib/db";
import { nearestCentre, searchSessions } from "@/lib/cdc/search";
import { sessionSearchSchema } from "@/lib/validation/cdc";
import { defineTool } from "../tool";

export const getApprovedTips = defineTool({
  name: "get_approved_tips",
  description: "Approved tips for a topic and language (max 5). Manno may only share tips returned here.",
  input: {
    topic: z.string().trim().min(2).max(40),
    lang: z.enum(["en", "hi", "hinglish", "te"]),
    limit: z.number().int().min(1).max(5).default(5),
  },
  async run(_ctx, { topic, lang, limit }) {
    const tips = await prisma.approvedTip.findMany({
      where: { topic, lang },
      select: { text: true, isDemo: true },
      orderBy: { createdAt: "asc" },
      take: limit,
    });
    return tips;
  },
  summarise: (r) => `${(r as unknown[]).length} tips`,
});

export const searchCdcSessions = defineTool({
  name: "search_cdc_sessions",
  description: "Verified CDC sessions from the Sethu directory, with centre, phone and distance. Never invent results.",
  input: {
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    area: z.string().trim().max(120).optional(),
    radiusKm: z.number().min(1).max(25).optional(),
    type: z.string().optional(),
    from: z.string().optional(),
    to: z.string().optional(),
    days: z.array(z.string()).optional(),
    language: z.string().optional(),
    mode: z.string().optional(),
    limit: z.number().int().min(1).max(10).default(10),
  },
  async run(_ctx, args) {
    const input = sessionSearchSchema.parse(args);
    const out = await searchSessions(input);
    return {
      origin: out.origin ? { label: out.origin.label, source: out.origin.source } : null,
      areaNotFound: out.areaNotFound,
      from: out.from,
      to: out.to,
      results: out.results.map((r) => ({
        id: r.id,
        title: r.title,
        type: r.type,
        centreName: r.centre.name,
        area: r.centre.area,
        phone: r.centre.phone,
        days: r.days,
        startTime: r.startTime,
        endTime: r.endTime,
        nextDate: r.nextDate,
        distanceKm: r.distanceKm,
        mode: r.mode,
        feeText: r.feeText,
        isDemo: r.centre.isDemo,
      })),
    };
  },
  summarise: (r) => `${(r as { results: unknown[] }).results.length} sessions`,
});

export const nearestCdc = defineTool({
  name: "nearest_cdc",
  description: "The nearest verified CDC centre's name and phone. Returns null if no location is known.",
  input: {
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    area: z.string().trim().max(120).optional(),
  },
  async run(_ctx, args) {
    const c = await nearestCentre(args);
    return c ? { name: c.name, phone: c.phone, area: c.area, distanceKm: c.distanceKm, isDemo: c.isDemo } : null;
  },
  summarise: (r) => (r ? "centre found" : "no centre"),
});
