import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { apiError, parseBody } from "@/lib/api";
import { requestParent } from "@/lib/auth";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { deleteMeSchema, updateMeSchema } from "@/lib/validation/auth";

const unauthorized = () => apiError(401, "unauthorized", "Please log in");

export async function GET(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  return NextResponse.json({ parent });
}

export async function PUT(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const parsed = await parseBody(req, updateMeSchema);
  if ("response" in parsed) return parsed.response;

  const updated = await prisma.parent.update({
    where: { id: parent.id },
    data: parsed.data,
    select: { id: true, name: true, email: true, preferredLang: true, area: true, lat: true, lng: true, role: true },
  });
  return NextResponse.json({ parent: updated });
}

/** Deletes the parent and, by cascade, every child, log, entry, message and saved session. */
export async function DELETE(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const parsed = await parseBody(req, deleteMeSchema);
  if ("response" in parsed) return parsed.response;

  await prisma.parent.delete({ where: { id: parent.id } });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
  return res;
}
