// Tiny CRUD handler factory for the admin directory editor. Admin role is checked here
// as well as in middleware (defence in depth).
import { NextResponse, type NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { z, type ZodTypeAny } from "zod";
import { apiError, parseBody, parseQuery, unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";

interface Delegate {
  findMany(args: object): Promise<unknown[]>;
  create(args: object): Promise<unknown>;
  update(args: object): Promise<unknown>;
  delete(args: object): Promise<unknown>;
}

async function requireAdmin(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return { response: unauthorized() };
  if (parent.role !== "admin") return { response: apiError(403, "forbidden", "Admins only") };
  return { parent };
}

function dbError(err: unknown): NextResponse {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2025") return apiError(404, "not_found", "Not found");
    if (err.code === "P2003") return apiError(422, "invalid_input", "Linked record does not exist");
  }
  throw err;
}

export function adminCrud<S extends ZodTypeAny>(opts: {
  delegate: () => Delegate;
  schema: S;
  toData?: (input: z.infer<S>) => object;
  list: object;
  key: string;
}) {
  const toData = opts.toData ?? ((x: z.infer<S>) => x as object);
  const idSchema = z.object({ id: z.string().uuid() });

  return {
    async GET(req: NextRequest): Promise<NextResponse> {
      const auth = await requireAdmin(req);
      if (auth.response) return auth.response;
      return NextResponse.json({ [opts.key]: await opts.delegate().findMany(opts.list) });
    },
    async POST(req: NextRequest): Promise<NextResponse> {
      const auth = await requireAdmin(req);
      if (auth.response) return auth.response;
      const parsed = await parseBody(req, opts.schema);
      if ("response" in parsed) return parsed.response;
      try {
        return NextResponse.json({ item: await opts.delegate().create({ data: toData(parsed.data) }) }, { status: 201 });
      } catch (err) {
        return dbError(err);
      }
    },
    async PUT(req: NextRequest): Promise<NextResponse> {
      const auth = await requireAdmin(req);
      if (auth.response) return auth.response;
      const parsed = await parseBody(req, z.object({ id: z.string().uuid(), data: opts.schema }));
      if ("response" in parsed) return parsed.response;
      try {
        const data = toData(parsed.data.data as z.infer<S>);
        return NextResponse.json({ item: await opts.delegate().update({ where: { id: parsed.data.id }, data }) });
      } catch (err) {
        return dbError(err);
      }
    },
    async DELETE(req: NextRequest): Promise<NextResponse> {
      const auth = await requireAdmin(req);
      if (auth.response) return auth.response;
      const q = parseQuery(req, idSchema);
      if ("response" in q) return q.response;
      try {
        await opts.delegate().delete({ where: { id: q.data.id } });
        return NextResponse.json({ ok: true });
      } catch (err) {
        return dbError(err);
      }
    },
  };
}
