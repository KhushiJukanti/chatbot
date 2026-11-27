import { describe, expect, it } from "vitest";
import { middleware } from "@/middleware";
import { signSession } from "@/lib/auth/session";
import { pageRequest } from "./helpers/http";

const parentToken = () => signSession({ parentId: "11111111-1111-4111-8111-111111111111", role: "parent" });
const adminToken = () => signSession({ parentId: "22222222-2222-4222-8222-222222222222", role: "admin" });

describe("middleware", () => {
  it.each(["/track", "/sessions", "/chat", "/timeline", "/settings", "/onboarding/child", "/admin"])(
    "redirects a logged-out visitor from %s to /login with ?next",
    async (path) => {
      const res = await middleware(pageRequest(path));
      expect(res.status).toBe(307);
      const loc = new URL(res.headers.get("location")!);
      expect(loc.pathname).toBe("/login");
      expect(loc.searchParams.get("next")).toBe(path);
    },
  );

  it.each(["/api/me", "/api/children", "/api/track/sheet", "/api/chat/messages"])("401 JSON for %s without a session", async (path) => {
    const res = await middleware(pageRequest(path));
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("unauthorized");
  });

  it.each(["/login", "/signup", "/api/auth/login", "/api/auth/signup"])("lets %s through without a session", async (path) => {
    const res = await middleware(pageRequest(path));
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("rejects a tampered or expired-looking token", async () => {
    const token = (await parentToken()).slice(0, -3) + "abc";
    const res = await middleware(pageRequest("/track", token));
    expect(res.status).toBe(307);
  });

  it("lets a logged-in parent into app pages and APIs", async () => {
    const token = await parentToken();
    for (const path of ["/track", "/api/me"]) {
      const res = await middleware(pageRequest(path, token));
      expect(res.headers.get("x-middleware-next")).toBe("1");
    }
  });

  it("sends a logged-in parent from /login to /track", async () => {
    const res = await middleware(pageRequest("/login", await parentToken()));
    expect(new URL(res.headers.get("location")!).pathname).toBe("/track");
  });

  it("keeps parents out of admin areas; lets admins in", async () => {
    const p = await parentToken();
    expect((await middleware(pageRequest("/admin", p))).status).toBe(307);
    expect((await middleware(pageRequest("/api/admin/centres", p))).status).toBe(403);
    const a = await adminToken();
    expect((await middleware(pageRequest("/admin", a))).headers.get("x-middleware-next")).toBe("1");
  });
});
