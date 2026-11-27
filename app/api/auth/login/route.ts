import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { apiError, clientIp, parseBody } from "@/lib/api";
import { verifyPassword } from "@/lib/auth/password";
import { clearFailures, isLimited, loginKey, recordFailure } from "@/lib/auth/rate-limit";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth/session";
import { loginSchema } from "@/lib/validation/auth";

const GENERIC = "Email or password is incorrect";

export async function POST(req: NextRequest) {
  const parsed = await parseBody(req, loginSchema);
  if ("response" in parsed) return parsed.response;
  const { email, password } = parsed.data;

  const key = loginKey(email, clientIp(req));
  if (isLimited(key)) {
    return apiError(429, "rate_limited", "Too many attempts. Please wait 15 minutes and try again.");
  }

  const parent = await prisma.parent.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, preferredLang: true, role: true, passwordHash: true },
  });
  const ok = await verifyPassword(password, parent?.passwordHash ?? null);
  if (!parent || !ok) {
    recordFailure(key);
    return apiError(401, "invalid_credentials", GENERIC);
  }

  clearFailures(key);
  const { passwordHash: _omit, ...publicParent } = parent;
  void _omit;
  const token = await signSession({ parentId: parent.id, role: parent.role });
  const res = NextResponse.json({ parent: publicParent }, { status: 200 });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return res;
}
