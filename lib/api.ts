// Shared helpers for route handlers: uniform error shape and session lookup.
import { NextResponse, type NextRequest } from "next/server";
import type { ZodError, ZodType, ZodTypeDef } from "zod";
import { SESSION_COOKIE, verifySession, type SessionClaims } from "@/lib/auth/session";

export type ErrorCode =
  | "invalid_input"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "rate_limited"
  | "invalid_credentials"
  | "server_error";

export function apiError(status: number, code: ErrorCode, message: string, details?: unknown) {
  return NextResponse.json({ error: { code, message, ...(details ? { details } : {}) } }, { status });
}

function zodDetails(err: ZodError) {
  return err.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
}

/** Parse a JSON body with a Zod schema. Returns data, or a ready 422 response. */
export async function parseBody<T>(
  req: Request,
  schema: ZodType<T, ZodTypeDef, unknown>,
): Promise<{ data: T } | { response: NextResponse }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { response: apiError(422, "invalid_input", "Body must be valid JSON") };
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    return { response: apiError(422, "invalid_input", "Some fields are invalid", zodDetails(result.error)) };
  }
  return { data: result.data };
}

export async function getRequestSession(req: NextRequest): Promise<SessionClaims | null> {
  return verifySession(req.cookies.get(SESSION_COOKIE)?.value);
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}
