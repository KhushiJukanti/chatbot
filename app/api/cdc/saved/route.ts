import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";

/** The parent's saved session ids (sessions at verified centres only). */
export async function GET(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const saved = await prisma.savedSession.findMany({
    where: { parentId: parent.id, session: { centre: { verified: true } } },
    select: { sessionId: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ sessionIds: saved.map((s) => s.sessionId) });
}
