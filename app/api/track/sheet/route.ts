import { NextResponse, type NextRequest } from "next/server";
import { childNotFound, parseQuery, unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";
import { loadSheet, ownedChild } from "@/lib/track/load";
import { sheetQuerySchema } from "@/lib/validation/track";

export async function GET(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const q = parseQuery(req, sheetQuerySchema);
  if ("response" in q) return q.response;
  const child = await ownedChild(parent.id, q.data.childId);
  if (!child) return childNotFound();

  const sheet = await loadSheet(child.id, { weekStart: q.data.weekStart, weeks: q.data.weeks });
  return NextResponse.json({ child: { id: child.id, firstName: child.firstName }, sheet });
}
