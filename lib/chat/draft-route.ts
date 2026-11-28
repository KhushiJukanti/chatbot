// Shared wrapper for the draft action routes (confirm / undo / clarify).
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { apiError, unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";
import { DraftError } from "@/lib/manno/drafts";
import { ToolCallError } from "@/lib/mcp/server";

type Ctx = { params: Promise<{ id: string }> };

export function draftRoute(run: (parentId: string, draftId: string, req: NextRequest) => Promise<unknown>) {
  return async (req: NextRequest, { params }: Ctx) => {
    const parent = await requestParent(req);
    if (!parent) return unauthorized();
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) return apiError(404, "not_found", "Draft not found");
    try {
      return NextResponse.json(await run(parent.id, id, req));
    } catch (err) {
      if (err instanceof DraftError) {
        const code = err.status === 404 ? "not_found" : err.status === 422 ? "invalid_input" : "conflict";
        return apiError(err.status, code, err.message);
      }
      if (err instanceof ToolCallError) return apiError(409, "conflict", err.message);
      throw err;
    }
  };
}

export async function jsonOr422<T>(req: NextRequest, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown = {};
  try {
    const text = await req.text();
    raw = text ? JSON.parse(text) : {};
  } catch {
    throw new DraftError("Body must be valid JSON", 422);
  }
  const r = schema.safeParse(raw);
  if (!r.success) throw new DraftError("Some fields are invalid", 422);
  return r.data;
}
