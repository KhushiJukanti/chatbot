import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { childNotFound, parseQuery, unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";

const PAGE = 30;

/** GET /api/chat/history?childId&cursor — newest page first; `cursor` is an ISO timestamp. */
export async function GET(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const q = parseQuery(req, z.object({ childId: z.string().uuid(), cursor: z.string().datetime().optional() }));
  if ("response" in q) return q.response;
  const child = await prisma.child.findFirst({ where: { id: q.data.childId, parentId: parent.id }, select: { id: true } });
  if (!child) return childNotFound();

  const rows = await prisma.message.findMany({
    where: {
      conversation: { parentId: parent.id, childId: child.id },
      ...(q.data.cursor ? { createdAt: { lt: new Date(q.data.cursor) } } : {}),
    },
    select: { id: true, role: true, text: true, lang: true, card: true, flagged: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: PAGE + 1,
  });
  const page = rows.slice(0, PAGE).reverse();
  return NextResponse.json({
    messages: page.map((m) => ({ ...m, cards: (m.card as unknown[] | null) ?? [], card: undefined })),
    nextCursor: rows.length > PAGE ? page[0]!.createdAt.toISOString() : null,
  });
}
