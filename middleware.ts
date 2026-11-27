// Protects every app page and every /api route except /api/auth/*.
// Pages redirect to /login; APIs return 401/403 JSON. Admin areas also require role "admin".
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";

const PUBLIC_PAGES = new Set(["/login", "/signup"]);

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PAGES.has(pathname) || pathname.startsWith("/api/auth/");
}

function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/") || pathname.startsWith("/api/admin/");
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  const isApi = pathname.startsWith("/api/");

  if (isPublicPath(pathname)) {
    // A logged-in parent visiting /login or /signup goes straight to the app.
    if (session && !isApi) return NextResponse.redirect(new URL("/track", req.url));
    return NextResponse.next();
  }

  if (!session) {
    if (isApi) {
      return NextResponse.json({ error: { code: "unauthorized", message: "Please log in" } }, { status: 401 });
    }
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  if (isAdminPath(pathname) && session.role !== "admin") {
    if (isApi) {
      return NextResponse.json({ error: { code: "forbidden", message: "Admins only" } }, { status: 403 });
    }
    return NextResponse.redirect(new URL("/track", req.url));
  }

  if (pathname === "/") return NextResponse.redirect(new URL("/track", req.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|ico|woff2?)$).*)"],
};
