import type { NextRequest } from "next/server";
import { childNotFound, parseQuery, unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";
import { addDays, mondayOf, todayISO } from "@/lib/track/dates";
import { loadSheet, ownedChild } from "@/lib/track/load";
import { renderTrackPdf } from "@/lib/track/pdf";
import { exportQuerySchema } from "@/lib/validation/track";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const q = parseQuery(req, exportQuerySchema);
  if ("response" in q) return q.response;
  const child = await ownedChild(parent.id, q.data.childId);
  if (!child) return childNotFound();

  const today = todayISO();
  const thisMonday = mondayOf(today);
  const weekStarts = Array.from({ length: q.data.weeks }, (_, i) => addDays(thisMonday, -7 * (q.data.weeks - 1 - i)));
  const weeks = await Promise.all(weekStarts.map((weekStart) => loadSheet(child.id, { weekStart, today })));

  const pdf = await renderTrackPdf({ childName: child.nickname || child.firstName, weeks, generatedOn: today });
  const safeName = child.firstName.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "child";
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="sethu-track-sheet-${safeName}-${today}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
