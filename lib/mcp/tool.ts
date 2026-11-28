// Shared tool plumbing: every tool validates input, checks ownership, writes an AuditLog row
// and returns JSON. Tools are the ONLY way Manno reaches data (Rule 8).
import type { z, ZodRawShape } from "zod";
import { prisma } from "@/lib/db";

export interface ToolContext {
  parentId: string;
}

export class ToolError extends Error {}

export interface SethuTool<S extends ZodRawShape = ZodRawShape> {
  name: string;
  description: string;
  input: S;
  run: (ctx: ToolContext, args: z.objectOutputType<S, z.ZodTypeAny>) => Promise<unknown>;
  summarise?: (result: unknown) => string;
}

export function defineTool<S extends ZodRawShape>(tool: SethuTool<S>): SethuTool<S> {
  return tool;
}

/** Throws unless the child belongs to the parent of this request. */
export async function assertOwnChild(ctx: ToolContext, childId: string) {
  const child = await prisma.child.findFirst({
    where: { id: childId, parentId: ctx.parentId },
    select: { id: true, firstName: true, nickname: true, dob: true, homePracticeGoals: true },
  });
  if (!child) throw new ToolError("Child not found for this parent");
  return child;
}

/** Keeps ids, enums and numbers; hides free text so the audit log holds no personal notes. */
export function redact(args: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(args)) {
    if (typeof v === "string") out[k] = /^[0-9a-f-]{36}$/i.test(v) || v.length <= 24 ? v : "[text]";
    else if (typeof v === "number" || typeof v === "boolean" || v === null) out[k] = v;
    else if (Array.isArray(v)) out[k] = `[${v.length} items]`;
    else out[k] = "[object]";
  }
  return out;
}

export async function audit(ctx: ToolContext, tool: string, args: Record<string, unknown>, resultSummary: string) {
  await prisma.auditLog.create({
    data: { parentId: ctx.parentId, tool, argsRedacted: redact(args) as object, resultSummary: resultSummary.slice(0, 300) },
  });
}
