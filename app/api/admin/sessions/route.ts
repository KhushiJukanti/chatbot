import { prisma } from "@/lib/db";
import { adminCrud } from "@/lib/admin/crud";
import { isoToDbDate } from "@/lib/track/dates";
import { sessionInputSchema } from "@/lib/validation/cdc";

const handlers = adminCrud({
  delegate: () => prisma.cdcSession,
  schema: sessionInputSchema,
  key: "sessions",
  toData: (s) => ({ ...s, validFrom: isoToDbDate(s.validFrom), validTo: isoToDbDate(s.validTo) }),
  list: { orderBy: [{ centre: { name: "asc" } }, { title: "asc" }], include: { centre: { select: { name: true, verified: true } } } },
});

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const DELETE = handlers.DELETE;
