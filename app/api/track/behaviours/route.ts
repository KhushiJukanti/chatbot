import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError, childNotFound, parseBody, parseQuery, unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";
import { ownedChild } from "@/lib/track/load";
import { createBehaviourSchema, idQuerySchema, updateBehaviourSchema } from "@/lib/validation/track";

const select = { id: true, name: true, nameLocal: true, area: true, direction: true, status: true, active: true } as const;
const notFound = () => apiError(404, "not_found", "Behaviour not found");

/** A tracked behaviour that belongs to one of this parent's children, or null. */
function ownedBehaviour(parentId: string, id: string) {
  return prisma.trackedBehaviour.findFirst({ where: { id, child: { parentId } }, select: { id: true, childId: true } });
}

export async function GET(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const q = parseQuery(req, z.object({ childId: z.string().uuid() }));
  if ("response" in q) return q.response;
  if (!(await ownedChild(parent.id, q.data.childId))) return childNotFound();
  const behaviours = await prisma.trackedBehaviour.findMany({
    where: { childId: q.data.childId },
    select,
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ behaviours });
}

export async function POST(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const parsed = await parseBody(req, createBehaviourSchema);
  if ("response" in parsed) return parsed.response;
  const { childId, ...data } = parsed.data;
  if (!(await ownedChild(parent.id, childId))) return childNotFound();

  const existing = await prisma.trackedBehaviour.findFirst({
    where: { childId, name: { equals: data.name, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing) return apiError(409, "conflict", "This behaviour is already on the track sheet");

  const behaviour = await prisma.trackedBehaviour.create({
    data: { childId, ...data, nameLocal: data.nameLocal ?? null },
    select,
  });
  return NextResponse.json({ behaviour }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const parsed = await parseBody(req, updateBehaviourSchema);
  if ("response" in parsed) return parsed.response;
  const { id, status, ...rest } = parsed.data;
  if (!(await ownedBehaviour(parent.id, id))) return notFound();

  const behaviour = await prisma.trackedBehaviour.update({
    where: { id },
    data: { ...rest, ...(status ? { status, active: status === "active" } : {}) },
    select,
  });
  return NextResponse.json({ behaviour });
}

/** Stops tracking a behaviour and deletes its entries (the UI warns first). Use PATCH status "paused" to keep them. */
export async function DELETE(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const q = parseQuery(req, idQuerySchema);
  if ("response" in q) return q.response;
  const owned = await ownedBehaviour(parent.id, q.data.id);
  if (!owned) return notFound();

  const [deletedEntries] = await prisma.$transaction([
    prisma.trackEntry.deleteMany({ where: { trackedBehaviourId: owned.id, childId: owned.childId } }),
    prisma.trackedBehaviour.delete({ where: { id: owned.id } }),
  ]);
  return NextResponse.json({ ok: true, deletedEntries: deletedEntries.count });
}
