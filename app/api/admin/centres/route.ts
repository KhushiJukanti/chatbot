import { prisma } from "@/lib/db";
import { adminCrud } from "@/lib/admin/crud";
import { centreInputSchema } from "@/lib/validation/cdc";

const handlers = adminCrud({
  delegate: () => prisma.cdcCentre,
  schema: centreInputSchema,
  key: "centres",
  list: { orderBy: { name: "asc" }, include: { _count: { select: { sessions: true } } } },
});

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const DELETE = handlers.DELETE;
