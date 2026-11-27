// Track sheet API against a real PostgreSQL test database.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { todayISO, addDays, mondayOf } from "@/lib/track/dates";
import { loadSheet } from "@/lib/track/load";
import { jsonRequest } from "../helpers/http";
import { hasDb, makeFamily, removeFamilies } from "./helpers";

const entries = await import("@/app/api/track/entries/route");
const behaviours = await import("@/app/api/track/behaviours/route");
const sheetRoute = await import("@/app/api/track/sheet/route");
const exportRoute = await import("@/app/api/track/export/route");

describe.skipIf(!hasDb)("track API (PostgreSQL)", () => {
  let A: Awaited<ReturnType<typeof makeFamily>>;
  let B: Awaited<ReturnType<typeof makeFamily>>;
  const today = todayISO();

  beforeAll(async () => {
    A = await makeFamily("a");
    B = await makeFamily("b");
  });
  afterAll(async () => {
    await removeFamilies([A.parent.id, B.parent.id]);
    await prisma.$disconnect();
  });

  const quickAdd = (token: string, body: Record<string, unknown>) =>
    entries.POST(jsonRequest("/api/track/entries", "POST", body, { token }));
  const base = () => ({
    childId: A.child.id,
    clientMessageId: randomUUID(),
    newBehaviour: { name: "Tantrums", area: "emotions", direction: "want_less" },
    date: today,
    count: 2,
    timeOfDay: "evening",
    intensity: "moderate",
    before: "TV switched off",
    after: "Calmed down in 10 min",
  });

  it("Quick add with a new behaviour creates the behaviour and the entry", async () => {
    const res = await quickAdd(A.token, base());
    expect(res.status).toBe(201);
    const { entry } = await res.json();
    expect(entry).toMatchObject({ behaviour: "Tantrums", area: "emotions", count: 2, date: today, before: "TV switched off" });
    const row = await prisma.trackEntry.findUnique({ where: { id: entry.id } });
    expect(row?.source).toBe("quick_add");
  });

  it("reuses a same-named behaviour instead of adding a duplicate row", async () => {
    await quickAdd(A.token, { ...base(), newBehaviour: { name: "tantrums", area: "emotions", direction: "want_less" } });
    expect(await prisma.trackedBehaviour.count({ where: { childId: A.child.id } })).toBe(1);
  });

  it("is idempotent on clientMessageId: the same id twice makes one record", async () => {
    const body = base();
    const first = await quickAdd(A.token, body);
    const second = await quickAdd(A.token, body);
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect((await second.json()).duplicate).toBe(true);
    expect(await prisma.trackEntry.count({ where: { clientMessageId: body.clientMessageId } })).toBe(1);
  });

  it("another parent cannot reuse someone else's clientMessageId", async () => {
    const body = base();
    await quickAdd(A.token, body);
    const res = await quickAdd(B.token, { ...body, childId: B.child.id });
    expect(res.status).toBe(409);
  });

  it.each([
    ["count 0", { count: 0 }],
    ["count 51", { count: 51 }],
    ["unknown area", { newBehaviour: { name: "X", area: "feelings", direction: "want_less" } }],
    ["future date", { date: addDays(today, 1) }],
    ["no behaviour chosen", { newBehaviour: undefined }],
  ])("422: %s", async (_label, patch) => {
    const res = await quickAdd(A.token, { ...base(), ...patch });
    expect(res.status).toBe(422);
  });

  it("a parent cannot add to, read, edit or delete another parent's child data", async () => {
    expect((await quickAdd(B.token, base())).status).toBe(404);

    const sheet = await sheetRoute.GET(jsonRequest(`/api/track/sheet?childId=${A.child.id}`, "GET", undefined, { token: B.token }));
    expect(sheet.status).toBe(404);

    const list = await behaviours.GET(jsonRequest(`/api/track/behaviours?childId=${A.child.id}`, "GET", undefined, { token: B.token }));
    expect(list.status).toBe(404);

    const target = await prisma.trackEntry.findFirstOrThrow({ where: { childId: A.child.id } });
    const patch = await entries.PATCH(jsonRequest("/api/track/entries", "PATCH", { id: target.id, count: 9 }, { token: B.token }));
    expect(patch.status).toBe(404);
    const del = await entries.DELETE(jsonRequest(`/api/track/entries?id=${target.id}`, "DELETE", undefined, { token: B.token }));
    expect(del.status).toBe(404);
    expect((await prisma.trackEntry.findUnique({ where: { id: target.id } }))?.count).not.toBe(9);

    const exp = await exportRoute.GET(jsonRequest(`/api/track/export?childId=${A.child.id}&weeks=2`, "GET", undefined, { token: B.token }));
    expect(exp.status).toBe(404);
  });

  it("edits an entry (source becomes edit) and deletes it", async () => {
    const { entry } = await (await quickAdd(A.token, base())).json();
    const res = await entries.PATCH(jsonRequest("/api/track/entries", "PATCH", { id: entry.id, count: 3, after: "Went to sleep" }, { token: A.token }));
    expect(res.status).toBe(200);
    const row = await prisma.trackEntry.findUniqueOrThrow({ where: { id: entry.id } });
    expect(row).toMatchObject({ count: 3, after: "Went to sleep", source: "edit" });
    expect((await entries.PATCH(jsonRequest("/api/track/entries", "PATCH", { id: entry.id, count: 60 }, { token: A.token }))).status).toBe(422);

    const del = await entries.DELETE(jsonRequest(`/api/track/entries?id=${entry.id}`, "DELETE", undefined, { token: A.token }));
    expect(del.status).toBe(200);
    expect(await prisma.trackEntry.findUnique({ where: { id: entry.id } })).toBeNull();
  });

  it("GET /api/track/sheet returns the grid for the parent's own child", async () => {
    const res = await sheetRoute.GET(jsonRequest(`/api/track/sheet?childId=${A.child.id}&weeks=2`, "GET", undefined, { token: A.token }));
    expect(res.status).toBe(200);
    const { sheet } = await res.json();
    expect(sheet.weekStart).toBe(mondayOf(today));
    expect(sheet.rows.map((r: { name: string }) => r.name)).toEqual(["Tantrums"]);
    expect(sheet.summaries).toHaveLength(2);
  });

  it("pausing keeps entries; stopping tracking deletes the behaviour and its entries", async () => {
    const b = await prisma.trackedBehaviour.findFirstOrThrow({ where: { childId: A.child.id } });
    const paused = await behaviours.PATCH(jsonRequest("/api/track/behaviours", "PATCH", { id: b.id, status: "paused" }, { token: A.token }));
    expect((await paused.json()).behaviour).toMatchObject({ status: "paused", active: false });
    expect(await prisma.trackEntry.count({ where: { trackedBehaviourId: b.id } })).toBeGreaterThan(0);

    expect((await behaviours.DELETE(jsonRequest(`/api/track/behaviours?id=${b.id}`, "DELETE", undefined, { token: B.token }))).status).toBe(404);
    const del = await behaviours.DELETE(jsonRequest(`/api/track/behaviours?id=${b.id}`, "DELETE", undefined, { token: A.token }));
    expect(del.status).toBe(200);
    expect(await prisma.trackEntry.count({ where: { childId: A.child.id } })).toBe(0);
  });

  it("exports a PDF", async () => {
    await quickAdd(A.token, base());
    const res = await exportRoute.GET(jsonRequest(`/api/track/export?childId=${A.child.id}&weeks=4`, "GET", undefined, { token: A.token }));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toMatch(/attachment; filename="sethu-track-sheet-Kida-/);
    const bytes = Buffer.from(await res.arrayBuffer());
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    expect((await exportRoute.GET(jsonRequest(`/api/track/export?childId=${A.child.id}&weeks=3`, "GET", undefined, { token: A.token }))).status).toBe(422);
  });
});

describe.skipIf(!hasDb)("seed data renders on the track sheet", () => {
  it("demo child Aarav: 4 rows, 3 weeks of data, a badge on Tantrums, and positive firsts", async () => {
    const parent = await prisma.parent.findUniqueOrThrow({ where: { email: "demo@sethu.test" } });
    const child = await prisma.child.findFirstOrThrow({ where: { parentId: parent.id, firstName: "Aarav" } });
    const sheet = await loadSheet(child.id, { weeks: 3 });

    expect(sheet.rows.map((r) => r.name)).toEqual(["Tantrums", "Night waking", "Says new words", "Plays alongside other kids"]);
    const tantrumTotals = sheet.summaries.map((w) => w.totals.find((t) => t.name === "Tantrums")!.total);
    expect(tantrumTotals).toEqual([6, 9, 14]);
    expect(sheet.badges.find((b) => b.name === "Tantrums")?.rules).toContain(3);
    expect(sheet.firsts.length).toBeGreaterThanOrEqual(1);
    expect(sheet.rows.every((r) => r.cells.length === 7)).toBe(true);
  });
});
