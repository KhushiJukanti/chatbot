import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { childNotFound, parseBody, unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";
import { AREAS, DIRECTIONS, behaviourName } from "@/lib/validation/track";

const schema = z.object({
  childId: z.string().uuid(),
  name: behaviourName,
  area: z.enum(AREAS),
  direction: z.enum(DIRECTIONS).default("just_watch"),
});

/**
 * The parent tapped "Track it" on a trackSuggest card. Only now is the behaviour added to the sheet
 * (as active), and earlier untracked entries with the same name are linked to it.
 */
export async function POST(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const parsed = await parseBody(req, schema);
  if ("response" in parsed) return parsed.response;
  const { childId, name, area, direction } = parsed.data;
  const child = await prisma.child.findFirst({ where: { id: childId, parentId: parent.id }, select: { id: true } });
  if (!child) return childNotFound();

  const behaviour = await prisma.$transaction(async (tx) => {
    const existing = await tx.trackedBehaviour.findFirst({ where: { childId, name: { equals: name, mode: "insensitive" } } });
    const b = existing
      ? await tx.trackedBehaviour.update({ where: { id: existing.id }, data: { status: "active", active: true } })
      : await tx.trackedBehaviour.create({ data: { childId, name, area, direction, status: "active", active: true } });
    await tx.trackEntry.updateMany({
      where: { childId, trackedBehaviourId: null, behaviour: { equals: name, mode: "insensitive" } },
      data: { trackedBehaviourId: b.id },
    });
    return b;
  });
  return NextResponse.json({ behaviour: { name: behaviour.name, status: behaviour.status } }, { status: 201 });
}
