import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError, unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";

type Ctx = { params: Promise<{ sessionId: string }> };
const notFound = () => apiError(404, "not_found", "Session not found");

/** Bookmark a session. Idempotent. Only sessions at verified centres can be saved. */
export async function POST(req: NextRequest, { params }: Ctx) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const { sessionId } = await params;
  if (!z.string().uuid().safeParse(sessionId).success) return notFound();
  const session = await prisma.cdcSession.findFirst({ where: { id: sessionId, centre: { verified: true } }, select: { id: true } });
  if (!session) return notFound();

  await prisma.savedSession.upsert({
    where: { parentId_sessionId: { parentId: parent.id, sessionId } },
    create: { parentId: parent.id, sessionId },
    update: {},
  });
  return NextResponse.json({ saved: true });
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const { sessionId } = await params;
  if (!z.string().uuid().safeParse(sessionId).success) return notFound();
  await prisma.savedSession.deleteMany({ where: { parentId: parent.id, sessionId } });
  return NextResponse.json({ saved: false });
}
