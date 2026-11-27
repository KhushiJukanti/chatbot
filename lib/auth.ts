// Server-side session helpers for server components and route handlers.
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";
import { getRequestSession } from "@/lib/api";

const parentSelect = {
  id: true,
  name: true,
  email: true,
  preferredLang: true,
  area: true,
  lat: true,
  lng: true,
  role: true,
} as const;

/** The logged-in parent for a server component, or null. Re-reads the DB so a deleted account is logged out. */
export async function currentParent() {
  const jar = await cookies();
  const claims = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!claims) return null;
  return prisma.parent.findUnique({ where: { id: claims.parentId }, select: parentSelect });
}

/** The logged-in parent for a route handler, or null. */
export async function requestParent(req: NextRequest) {
  const claims = await getRequestSession(req);
  if (!claims) return null;
  return prisma.parent.findUnique({ where: { id: claims.parentId }, select: parentSelect });
}

export type CurrentParent = NonNullable<Awaited<ReturnType<typeof currentParent>>>;
