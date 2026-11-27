import { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/session";

export function jsonRequest(
  url: string,
  method: string,
  body?: unknown,
  opts: { token?: string; ip?: string; rawBody?: string } = {},
) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opts.ip) headers["x-forwarded-for"] = opts.ip;
  if (opts.token) headers.cookie = `${SESSION_COOKIE}=${opts.token}`;
  return new NextRequest(`http://localhost${url}`, {
    method,
    headers,
    body: opts.rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
}

export function pageRequest(path: string, token?: string) {
  return new NextRequest(`http://localhost${path}`, {
    headers: token ? { cookie: `${SESSION_COOKIE}=${token}` } : {},
  });
}
