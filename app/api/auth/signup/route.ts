import { NextResponse, type NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { apiError, parseBody } from "@/lib/api";
import { hashPassword } from "@/lib/auth/password";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth/session";
import { signupSchema } from "@/lib/validation/auth";

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, signupSchema);
  if ("response" in parsed) return parsed.response;
  const { name, email, password, language } = parsed.data;

  const existing = await prisma.parent.findUnique({ where: { email }, select: { id: true } });
  if (existing) return apiError(409, "conflict", "An account with this email already exists");

  let parent;
  try {
    parent = await prisma.parent.create({
      data: {
        name,
        email,
        passwordHash: await hashPassword(password),
        preferredLang: language,
        consentAt: new Date(),
      },
      select: { id: true, name: true, email: true, preferredLang: true, role: true },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return apiError(409, "conflict", "An account with this email already exists");
    }
    throw err;
  }

  const token = await signSession({ parentId: parent.id, role: parent.role });
  const res = NextResponse.json({ parent }, { status: 201 });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return res;
}
