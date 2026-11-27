import { NextResponse, type NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { apiError, childNotFound, parseBody, parseQuery, unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";
import { isoToDbDate } from "@/lib/track/dates";
import { entrySelect, ownedChild, toEntryRow } from "@/lib/track/load";
import { createEntrySchema, idQuerySchema, updateEntrySchema } from "@/lib/validation/track";

const notFound = () => apiError(404, "not_found", "Entry not found");

/** Returns the existing entry for a clientMessageId if it belongs to this parent; "foreign" if someone else's. */
async function findByClientId(parentId: string, clientMessageId: string) {
  const e = await prisma.trackEntry.findUnique({
    where: { clientMessageId },
    select: { ...entrySelect, child: { select: { parentId: true } } },
  });
  if (!e) return null;
  if (e.child.parentId !== parentId) return "foreign" as const;
  const { child: _c, ...row } = e;
  void _c;
  return toEntryRow(row);
}

/** Quick add. Idempotent on clientMessageId: a retry returns the first entry with 200. */
export async function POST(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const parsed = await parseBody(req, createEntrySchema);
  if ("response" in parsed) return parsed.response;
  const { childId, clientMessageId, trackedBehaviourId, newBehaviour, behaviourText, ...fields } = parsed.data;

  const dup = await findByClientId(parent.id, clientMessageId);
  if (dup === "foreign") return apiError(409, "conflict", "clientMessageId already used");
  if (dup) return NextResponse.json({ entry: dup, duplicate: true }, { status: 200 });

  if (!(await ownedChild(parent.id, childId))) return childNotFound();

  try {
    const entry = await prisma.$transaction(async (tx) => {
      let behaviour: { id: string; name: string; area: Prisma.TrackEntryCreateInput["area"] } | null;
      if (trackedBehaviourId) {
        behaviour = await tx.trackedBehaviour.findFirst({
          where: { id: trackedBehaviourId, childId },
          select: { id: true, name: true, area: true },
        });
        if (!behaviour) throw new BehaviourMissing();
      } else {
        const nb = newBehaviour!;
        // Reuse a same-named behaviour instead of creating a duplicate row on the sheet.
        behaviour =
          (await tx.trackedBehaviour.findFirst({
            where: { childId, name: { equals: nb.name, mode: "insensitive" } },
            select: { id: true, name: true, area: true },
          })) ??
          (await tx.trackedBehaviour.create({
            data: { childId, name: nb.name, area: nb.area, direction: nb.direction },
            select: { id: true, name: true, area: true },
          }));
      }
      return tx.trackEntry.create({
        data: {
          childId,
          trackedBehaviourId: behaviour.id,
          area: behaviour.area,
          behaviour: behaviourText ?? behaviour.name,
          date: isoToDbDate(fields.date),
          timeOfDay: fields.timeOfDay ?? null,
          count: fields.count,
          intensity: fields.intensity ?? null,
          durationMin: fields.durationMin ?? null,
          before: fields.before ?? null,
          after: fields.after ?? null,
          setting: fields.setting ?? null,
          isNewSkill: fields.isNewSkill,
          isLostSkill: fields.isLostSkill,
          source: "quick_add",
          clientMessageId,
        },
        select: entrySelect,
      });
    });
    return NextResponse.json({ entry: toEntryRow(entry) }, { status: 201 });
  } catch (err) {
    if (err instanceof BehaviourMissing) return apiError(404, "not_found", "Behaviour not found");
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      // Lost a race with an identical retry: return the winner.
      const again = await findByClientId(parent.id, clientMessageId);
      if (again && again !== "foreign") return NextResponse.json({ entry: again, duplicate: true }, { status: 200 });
      return apiError(409, "conflict", "clientMessageId already used");
    }
    throw err;
  }
}

class BehaviourMissing extends Error {}

export async function PATCH(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const parsed = await parseBody(req, updateEntrySchema);
  if ("response" in parsed) return parsed.response;
  const { id, date, behaviourText, ...rest } = parsed.data;

  const owned = await prisma.trackEntry.findFirst({ where: { id, child: { parentId: parent.id } }, select: { id: true } });
  if (!owned) return notFound();

  const entry = await prisma.trackEntry.update({
    where: { id },
    data: {
      ...rest,
      ...(date ? { date: isoToDbDate(date) } : {}),
      ...(behaviourText ? { behaviour: behaviourText } : {}),
      source: "edit",
    },
    select: entrySelect,
  });
  return NextResponse.json({ entry: toEntryRow(entry) });
}

export async function DELETE(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const q = parseQuery(req, idQuerySchema);
  if ("response" in q) return q.response;
  const result = await prisma.trackEntry.deleteMany({ where: { id: q.data.id, child: { parentId: parent.id } } });
  if (result.count === 0) return notFound();
  return NextResponse.json({ ok: true });
}
