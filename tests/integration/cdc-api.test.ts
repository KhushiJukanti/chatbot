// CDC directory search against the seeded test database (6 demo centres, 13 sessions:
// one centre unverified, one session expired).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { searchSessions, nearestCentre, type SessionResult } from "@/lib/cdc/search";
import { sessionSearchSchema } from "@/lib/validation/cdc";
import { addDays, todayISO } from "@/lib/track/dates";
import { jsonRequest } from "../helpers/http";
import { hasDb, makeFamily, removeFamilies } from "./helpers";

const sessionsRoute = await import("@/app/api/cdc/sessions/route");
const centreRoute = await import("@/app/api/cdc/centres/[id]/route");
const savedRoute = await import("@/app/api/cdc/saved/[sessionId]/route");
const savedList = await import("@/app/api/cdc/saved/route");

const KUKATPALLY = { lat: 17.4948, lng: 78.3996 };
const search = (q: Record<string, unknown>) => searchSessions(sessionSearchSchema.parse(q));
const weekdayOf = (iso: string) => ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date(`${iso}T00:00:00Z`).getUTCDay()]!;

describe.skipIf(!hasDb)("CDC search (PostgreSQL)", () => {
  it("returns only verified centres and sessions still valid", async () => {
    const { results } = await search({ radiusKm: 25, ...KUKATPALLY });
    expect(results.length).toBeGreaterThan(5);
    expect(results.some((r) => r.centre.name === "Demo CDC LB Nagar")).toBe(false); // unverified
    expect(results.some((r) => /expired/i.test(r.title))).toBe(false);
    const verified = await prisma.cdcCentre.findMany({ where: { id: { in: results.map((r) => r.centre.id) } }, select: { verified: true } });
    expect(verified.every((c) => c.verified)).toBe(true);
  });

  it("invents nothing: every field matches the directory row", async () => {
    const { results } = await search({ radiusKm: 25, ...KUKATPALLY });
    for (const r of results) {
      const row = await prisma.cdcSession.findUniqueOrThrow({ where: { id: r.id }, include: { centre: true } });
      expect(r).toMatchObject({
        title: row.title,
        type: row.type,
        startTime: row.startTime,
        endTime: row.endTime,
        feeText: row.feeText,
        seats: row.seats,
        mode: row.mode,
        ageMinMonths: row.ageMinMonths,
        ageMaxMonths: row.ageMaxMonths,
      });
      expect([...r.days].sort()).toEqual([...row.days].sort());
      expect(r.languages).toEqual(row.languages);
      expect(r.centre).toMatchObject({ name: row.centre.name, phone: row.centre.phone, lat: row.centre.lat, lng: row.centre.lng, address: row.centre.address });
    }
  });

  it("sorts by distance, then soonest", async () => {
    const { results, origin } = await search({ area: "Kukatpally, Hyderabad", radiusKm: 25 });
    expect(origin?.label).toBe("Kukatpally");
    const inPerson = results.filter((r) => r.mode === "in_person");
    expect(inPerson[0]!.centre.name).toBe("Demo CDC Kukatpally");
    const d = results.map((r) => r.distanceKm ?? Infinity);
    expect(d).toEqual([...d].sort((a, b) => a - b));
    // Same centre: soonest first.
    const kk = results.filter((r) => r.centre.name === "Demo CDC Kukatpally").map((r) => `${r.nextDate} ${r.startTime}`);
    expect(kk).toEqual([...kk].sort());
  });

  it("radius: Secunderabad (~12 km) is outside 10 km of Kukatpally but inside 25 km", async () => {
    const near = await search({ ...KUKATPALLY, radiusKm: 10, mode: "in_person" });
    const wide = await search({ ...KUKATPALLY, radiusKm: 25, mode: "in_person" });
    expect(near.results.some((r) => r.centre.area === "Secunderabad")).toBe(false);
    expect(wide.results.some((r) => r.centre.area === "Secunderabad")).toBe(true);
    expect(near.results.every((r) => (r.distanceKm ?? 99) <= 10)).toBe(true);
  });

  it.each([
    ["type", { type: "speech" }, (r: SessionResult) => r.type === "speech"],
    ["mode", { mode: "online" }, (r: SessionResult) => r.mode === "online"],
    ["language", { language: "hi" }, (r: SessionResult) => r.languages.includes("hi")],
  ])("filter by %s", async (_n, filter, check) => {
    const { results } = await search({ ...KUKATPALLY, radiusKm: 25, ...filter });
    expect(results.length).toBeGreaterThan(0);
    expect(results.every(check)).toBe(true);
  });

  it("weekends: every result meets on a Sat or Sun, and nextDate is a weekend day", async () => {
    const today = todayISO();
    const { results } = await search({ ...KUKATPALLY, radiusKm: 25, from: today, to: addDays(today, 27), days: ["sat", "sun"] });
    expect(results.length).toBeGreaterThan(0);
    for (const r of results) {
      expect(r.days.some((d) => d === "sat" || d === "sun")).toBe(true);
      expect(["sat", "sun"]).toContain(weekdayOf(r.nextDate));
    }
  });

  it("date range: nothing outside it, and nothing valid only after it", async () => {
    const from = todayISO();
    const to = addDays(from, 6);
    const { results } = await search({ ...KUKATPALLY, radiusKm: 25, from, to });
    for (const r of results) {
      expect(r.nextDate >= from && r.nextDate <= to).toBe(true);
      expect(r.days).toContain(weekdayOf(r.nextDate));
    }
  });

  it("no matches → empty list (nothing made up)", async () => {
    const { results } = await search({ ...KUKATPALLY, radiusKm: 25, type: "physio", mode: "online" });
    expect(results).toEqual([]);
  });

  it("unknown area → all sessions without distances, flagged", async () => {
    const out = await search({ area: "Atlantis" });
    expect(out.areaNotFound).toBe(true);
    expect(out.origin).toBeNull();
    expect(out.results.every((r) => r.distanceKm === null)).toBe(true);
  });

  it("nearestCentre picks the closest verified centre, or null without a place", async () => {
    expect((await nearestCentre({ area: "LB Nagar" }))?.name).not.toBe("Demo CDC LB Nagar"); // unverified
    expect((await nearestCentre(KUKATPALLY))?.name).toBe("Demo CDC Kukatpally");
    expect(await nearestCentre({})).toBeNull();
  });
});

describe.skipIf(!hasDb)("CDC routes (PostgreSQL)", () => {
  let A: Awaited<ReturnType<typeof makeFamily>>;
  let B: Awaited<ReturnType<typeof makeFamily>>;
  beforeAll(async () => {
    A = await makeFamily("cdc-a");
    B = await makeFamily("cdc-b");
  });
  afterAll(async () => {
    await removeFamilies([A.parent.id, B.parent.id]);
  });

  it("GET /api/cdc/sessions accepts the spec's params and always adds the call-to-confirm note", async () => {
    const res = await sessionsRoute.GET(jsonRequest(`/api/cdc/sessions?area=Kukatpally&type=speech&lang=te&radius=25`, "GET", undefined, { token: A.token }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.note).toBe("Timings can change, so please call to confirm.");
    expect(body.results.every((r: SessionResult) => r.type === "speech" && r.languages.includes("te"))).toBe(true);
    expect((await sessionsRoute.GET(jsonRequest(`/api/cdc/sessions?radius=500`, "GET", undefined, { token: A.token }))).status).toBe(422);
  });

  it("GET /api/cdc/centres/:id hides unverified centres and expired sessions", async () => {
    const unverified = await prisma.cdcCentre.findFirstOrThrow({ where: { name: "Demo CDC LB Nagar" } });
    expect((await centreRoute.GET(jsonRequest(`/api/cdc/centres/${unverified.id}`, "GET", undefined, { token: A.token }), { params: Promise.resolve({ id: unverified.id }) })).status).toBe(404);

    const ameerpet = await prisma.cdcCentre.findFirstOrThrow({ where: { name: "Demo CDC Ameerpet" } });
    const res = await centreRoute.GET(jsonRequest(`/api/cdc/centres/${ameerpet.id}`, "GET", undefined, { token: A.token }), { params: Promise.resolve({ id: ameerpet.id }) });
    const { centre } = await res.json();
    expect(centre.sessions.some((s: { title: string }) => /expired/i.test(s.title))).toBe(false);
    expect(centre.phone).toBe(ameerpet.phone);
  });

  it("Save is per parent, idempotent, and only for verified centres", async () => {
    const s = await prisma.cdcSession.findFirstOrThrow({ where: { centre: { verified: true } } });
    const ctx = { params: Promise.resolve({ sessionId: s.id }) };
    expect((await savedRoute.POST(jsonRequest(`/api/cdc/saved/${s.id}`, "POST", undefined, { token: A.token }), ctx)).status).toBe(200);
    expect((await savedRoute.POST(jsonRequest(`/api/cdc/saved/${s.id}`, "POST", undefined, { token: A.token }), { params: Promise.resolve({ sessionId: s.id }) })).status).toBe(200);
    expect(await prisma.savedSession.count({ where: { parentId: A.parent.id } })).toBe(1);

    const listA = await (await savedList.GET(jsonRequest("/api/cdc/saved", "GET", undefined, { token: A.token }))).json();
    const listB = await (await savedList.GET(jsonRequest("/api/cdc/saved", "GET", undefined, { token: B.token }))).json();
    expect(listA.sessionIds).toEqual([s.id]);
    expect(listB.sessionIds).toEqual([]);

    const hidden = await prisma.cdcSession.findFirstOrThrow({ where: { centre: { verified: false } } });
    expect((await savedRoute.POST(jsonRequest(`/api/cdc/saved/${hidden.id}`, "POST", undefined, { token: A.token }), { params: Promise.resolve({ sessionId: hidden.id }) })).status).toBe(404);

    expect((await savedRoute.DELETE(jsonRequest(`/api/cdc/saved/${s.id}`, "DELETE", undefined, { token: A.token }), { params: Promise.resolve({ sessionId: s.id }) })).status).toBe(200);
    expect(await prisma.savedSession.count({ where: { parentId: A.parent.id } })).toBe(0);
  });
});
