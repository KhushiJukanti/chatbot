import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { childNotFound, parseQuery, unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";
import { daySnapshot, weekSnapshot } from "@/lib/chat/snapshot";
import { ownedChild } from "@/lib/track/load";

/** GET /api/snapshot?childId&range=day|week */
export async function GET(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const q = parseQuery(req, z.object({ childId: z.string().uuid(), range: z.enum(["day", "week"]).default("day") }));
  if ("response" in q) return q.response;
  if (!(await ownedChild(parent.id, q.data.childId))) return childNotFound();
  return NextResponse.json(q.data.range === "day" ? await daySnapshot(q.data.childId) : await weekSnapshot(q.data.childId));
}
