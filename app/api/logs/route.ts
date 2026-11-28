import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { childNotFound, parseQuery, unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";
import { isValidISODate, isoToDbDate } from "@/lib/track/dates";
import { ownedChild } from "@/lib/track/load";

/** GET /api/logs?childId&date — the parent's own activity logs for one day. */
export async function GET(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const q = parseQuery(req, z.object({ childId: z.string().uuid(), date: z.string().refine(isValidISODate, "Use YYYY-MM-DD") }));
  if ("response" in q) return q.response;
  if (!(await ownedChild(parent.id, q.data.childId))) return childNotFound();
  const logs = await prisma.activityLog.findMany({
    where: { childId: q.data.childId, eventDate: isoToDbDate(q.data.date) },
    orderBy: { createdAt: "asc" },
    select: { id: true, caption: true, tags: true, activities: true, mood: true, sleepStart: true, sleepEnd: true, meals: true, eventDate: true, sourceLanguage: true, originalText: true },
  });
  return NextResponse.json({ logs });
}
