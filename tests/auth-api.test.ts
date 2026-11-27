import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeStore } from "./helpers/fake-db";
import { jsonRequest } from "./helpers/http";
import { SESSION_COOKIE, signSession, verifySession } from "@/lib/auth/session";
import { resetRateLimitForTests } from "@/lib/auth/rate-limit";

vi.mock("@/lib/db", async () => ({ prisma: (await import("./helpers/fake-db")).fakePrisma }));
// The fake throws an error with code P2002; make the route treat it like Prisma's unique violation.
vi.mock("@prisma/client", () => ({
  Prisma: { PrismaClientKnownRequestError: class extends Error { code = "P2002"; } },
}));

const { POST: signup } = await import("@/app/api/auth/signup/route");
const { POST: login } = await import("@/app/api/auth/login/route");
const { POST: logout } = await import("@/app/api/auth/logout/route");
const me = await import("@/app/api/me/route");
const kids = await import("@/app/api/children/route");

const PASSWORD = "Correct-Horse-42";
const valid = { name: "Lakshmi", email: "Lakshmi@Example.com", password: PASSWORD, language: "te", consent: true };

async function signupOk(email = valid.email) {
  const res = await signup(jsonRequest("/api/auth/signup", "POST", { ...valid, email }));
  expect(res.status).toBe(201);
  return res.cookies.get(SESSION_COOKIE)!.value;
}

let logSpies: ReturnType<typeof vi.spyOn>[] = [];

beforeEach(() => {
  fakeStore.reset();
  resetRateLimitForTests();
  logSpies = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
    vi.spyOn(console, m).mockImplementation(() => {}),
  );
});

afterEach(() => {
  // Rule: the plain-text password must never reach any log line.
  for (const spy of logSpies) {
    for (const call of spy.mock.calls) expect(JSON.stringify(call)).not.toContain(PASSWORD);
    spy.mockRestore();
  }
});

describe("POST /api/auth/signup", () => {
  it("201: creates the parent, lowercases email, sets a secure session cookie", async () => {
    const res = await signup(jsonRequest("/api/auth/signup", "POST", valid));
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.parent).toMatchObject({ name: "Lakshmi", email: "lakshmi@example.com", preferredLang: "te" });
    expect(JSON.stringify(body)).not.toContain("passwordHash");

    const cookie = res.cookies.get(SESSION_COOKIE)!;
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe("lax");
    expect(cookie.maxAge).toBe(7 * 24 * 60 * 60);
    expect(await verifySession(cookie.value)).toMatchObject({ parentId: body.parent.id, role: "parent" });
  });

  it("stores only a bcrypt (cost 12) hash, never the plain password", async () => {
    await signupOk();
    const row = [...fakeStore.parents.values()][0]!;
    expect(row.passwordHash).not.toBe(PASSWORD);
    expect(String(row.passwordHash)).toMatch(/^\$2[aby]\$12\$/);
    expect(JSON.stringify(row)).not.toContain(PASSWORD);
    expect(row.consentAt).toBeInstanceOf(Date);
  });

  it("409: email already exists (case-insensitive)", async () => {
    await signupOk();
    const res = await signup(jsonRequest("/api/auth/signup", "POST", { ...valid, email: "LAKSHMI@example.COM" }));
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("conflict");
  });

  it.each([
    ["short password", { ...valid, password: "short" }],
    ["missing consent", { ...valid, consent: false }],
    ["bad email", { ...valid, email: "not-an-email" }],
    ["unknown language", { ...valid, language: "fr" }],
    ["missing name", { ...valid, name: "" }],
  ])("422: %s", async (_label, body) => {
    const res = await signup(jsonRequest("/api/auth/signup", "POST", body));
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
    expect(fakeStore.parents.size).toBe(0);
  });

  it("422: body is not JSON", async () => {
    const res = await signup(jsonRequest("/api/auth/signup", "POST", undefined, { rawBody: "{oops" }));
    expect(res.status).toBe(422);
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    await signupOk();
  });

  it("200: correct credentials set a session cookie; email is case-insensitive", async () => {
    const res = await login(jsonRequest("/api/auth/login", "POST", { email: "LAKSHMI@example.com", password: PASSWORD }));
    expect(res.status).toBe(200);
    expect(res.cookies.get(SESSION_COOKIE)?.httpOnly).toBe(true);
    expect(JSON.stringify(await res.json())).not.toContain("passwordHash");
  });

  it("401: wrong password and unknown email give the same generic message", async () => {
    const a = await login(jsonRequest("/api/auth/login", "POST", { email: valid.email, password: "wrong-password" }));
    const b = await login(jsonRequest("/api/auth/login", "POST", { email: "nobody@example.com", password: PASSWORD }));
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    const [ja, jb] = [await a.json(), await b.json()];
    expect(ja).toEqual(jb);
    expect(ja.error.message).toBe("Email or password is incorrect");
    expect(a.cookies.get(SESSION_COOKIE)).toBeUndefined();
  });

  it("429: after 5 failed attempts per email + IP, even the right password is refused", async () => {
    const attempt = (password: string, ip = "10.0.0.1") =>
      login(jsonRequest("/api/auth/login", "POST", { email: valid.email, password }, { ip }));
    for (let i = 0; i < 5; i++) expect((await attempt("wrong-password")).status).toBe(401);
    expect((await attempt("wrong-password")).status).toBe(429);
    expect((await attempt(PASSWORD)).status).toBe(429);
    // A different IP is a different key.
    expect((await attempt(PASSWORD, "10.0.0.2")).status).toBe(200);
  }, 30_000);
});

describe("logout, /api/me and /api/children", () => {
  it("logout clears the cookie", async () => {
    const res = await logout();
    const cookie = res.cookies.get(SESSION_COOKIE)!;
    expect(cookie.value).toBe("");
    expect(cookie.maxAge).toBe(0);
  });

  it("401 without a session", async () => {
    expect((await me.GET(jsonRequest("/api/me", "GET"))).status).toBe(401);
    expect((await kids.GET(jsonRequest("/api/children", "GET"))).status).toBe(401);
  });

  it("401 for a valid token whose account no longer exists", async () => {
    const token = await signSession({ parentId: "00000000-0000-4000-8000-000000000000", role: "parent" });
    expect((await me.GET(jsonRequest("/api/me", "GET", undefined, { token }))).status).toBe(401);
  });

  it("updates language and area", async () => {
    const token = await signupOk();
    const res = await me.PUT(jsonRequest("/api/me", "PUT", { preferredLang: "hi", area: "Kukatpally, Hyderabad" }, { token }));
    expect(res.status).toBe(200);
    expect((await res.json()).parent).toMatchObject({ preferredLang: "hi", area: "Kukatpally, Hyderabad" });
    const bad = await me.PUT(jsonRequest("/api/me", "PUT", { role: "admin" }, { token }));
    expect(bad.status).toBe(422); // cannot promote yourself
  });

  it("adds a child, and a parent cannot see or edit another parent's child", async () => {
    const tokenA = await signupOk("a@example.com");
    const tokenB = await signupOk("b@example.com");
    const created = await kids.POST(jsonRequest("/api/children", "POST", { firstName: "Aarav", nickname: "", dob: "2023-05-01" }, { token: tokenA }));
    expect(created.status).toBe(201);
    const { child } = await created.json();
    expect(child.nickname).toBeNull();

    const listB = await (await kids.GET(jsonRequest("/api/children", "GET", undefined, { token: tokenB }))).json();
    expect(listB.children).toEqual([]);
    const editB = await kids.PUT(jsonRequest("/api/children", "PUT", { id: child.id, firstName: "X" }, { token: tokenB }));
    expect(editB.status).toBe(404);
  });

  it("422: child date of birth in the future", async () => {
    const token = await signupOk();
    const res = await kids.POST(jsonRequest("/api/children", "POST", { firstName: "Aarav", dob: "2999-01-01" }, { token }));
    expect(res.status).toBe(422);
  });

  it("DELETE /api/me requires confirmation, then deletes the parent and their children", async () => {
    const token = await signupOk();
    await kids.POST(jsonRequest("/api/children", "POST", { firstName: "Aarav" }, { token }));
    expect((await me.DELETE(jsonRequest("/api/me", "DELETE", {}, { token }))).status).toBe(422);

    const res = await me.DELETE(jsonRequest("/api/me", "DELETE", { confirm: true }, { token }));
    expect(res.status).toBe(200);
    expect(res.cookies.get(SESSION_COOKIE)?.maxAge).toBe(0);
    expect(fakeStore.parents.size).toBe(0);
    expect(fakeStore.children.size).toBe(0);
  });
});
