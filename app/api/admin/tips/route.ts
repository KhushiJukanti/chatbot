import { prisma } from "@/lib/db";
import { adminCrud } from "@/lib/admin/crud";
import { tipInputSchema } from "@/lib/validation/cdc";

const handlers = adminCrud({
  delegate: () => prisma.approvedTip,
  schema: tipInputSchema,
  key: "tips",
  list: { orderBy: [{ lang: "asc" }, { topic: "asc" }, { createdAt: "asc" }] },
});

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const DELETE = handlers.DELETE;
