// Admin directory editor API. Creates only UNVERIFIED centres so parallel search tests never see them.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { signSession } from "@/lib/auth/session";
import { jsonRequest } from "../helpers/http";
import { hasDb, makeFamily, removeFamilies } from "./helpers";

const centres = await import("@/app/api/admin/centres/route");
const sessions = await import("@/app/api/admin/sessions/route");
const tips = await import("@/app/api/admin/tips/route");

const centre = {
  name: "Test centre (admin test)", address: "Test address", area: "Test area", city: "Hyderabad",
  lat: 17.4, lng: 78.4, phone: "040-0000-9999", languages: ["en"], verified: false, isDemo: true,
};

describe.skipIf(!hasDb)("admin API (PostgreSQL)", () => {
  let parent: Awaited<ReturnType<typeof makeFamily>>;
  let adminToken: string;
  const created: { centres: string[]; tips: string[] } = { centres: [], tips: [] };

  beforeAll(async () => {
    parent = await makeFamily("admin-test-parent");
    const admin = await prisma.parent.findUniqueOrThrow({ where: { email: "admin@sethu.test" } });
    adminToken = await signSession({ parentId: admin.id, role: "admin" });
  });
  afterAll(async () => {
    await prisma.cdcCentre.deleteMany({ where: { id: { in: created.centres } } });
    await prisma.approvedTip.deleteMany({ where: { id: { in: created.tips } } });
    await removeFamilies([parent.parent.id]);
  });

  it("parents get 403 on every admin route (checked in the handler, not only middleware)", async () => {
    for (const mod of [centres, sessions, tips]) {
      expect((await mod.GET(jsonRequest("/api/admin/x", "GET", undefined, { token: parent.token }))).status).toBe(403);
      expect((await mod.POST(jsonRequest("/api/admin/x", "POST", {}, { token: parent.token }))).status).toBe(403);
    }
    // A forged admin claim for a parent account doesn't help: the role is re-read from the DB.
    const forged = await signSession({ parentId: parent.parent.id, role: "admin" });
    expect((await centres.GET(jsonRequest("/api/admin/centres", "GET", undefined, { token: forged }))).status).toBe(403);
  });

  it("creates, updates and deletes a centre and a session", async () => {
    const res = await centres.POST(jsonRequest("/api/admin/centres", "POST", centre, { token: adminToken }));
    expect(res.status).toBe(201);
    const { item: c } = await res.json();
    created.centres.push(c.id);

    const upd = await centres.PUT(jsonRequest("/api/admin/centres", "PUT", { id: c.id, data: { ...centre, phone: "040-0000-9998" } }, { token: adminToken }));
    expect((await upd.json()).item.phone).toBe("040-0000-9998");

    const session = {
      centreId: c.id, type: "speech", title: "Admin test group", ageMinMonths: 12, ageMaxMonths: 60, days: ["mon", "wed"],
      startTime: "10:00", endTime: "11:00", mode: "in_person", languages: ["en"], feeText: null, seats: 5,
      validFrom: "2026-01-01", validTo: "2026-12-31",
    };
    const sres = await sessions.POST(jsonRequest("/api/admin/sessions", "POST", session, { token: adminToken }));
    expect(sres.status).toBe(201);
    const { item: s } = await sres.json();
    expect(s.validTo.slice(0, 10)).toBe("2026-12-31");

    const bad = await sessions.POST(jsonRequest("/api/admin/sessions", "POST", { ...session, endTime: "09:00" }, { token: adminToken }));
    expect(bad.status).toBe(422);
    const missingCentre = await sessions.POST(jsonRequest("/api/admin/sessions", "POST", { ...session, centreId: "00000000-0000-4000-8000-000000000000" }, { token: adminToken }));
    expect(missingCentre.status).toBe(422);

    expect((await sessions.DELETE(jsonRequest(`/api/admin/sessions?id=${s.id}`, "DELETE", undefined, { token: adminToken }))).status).toBe(200);
    expect((await centres.DELETE(jsonRequest(`/api/admin/centres?id=${c.id}`, "DELETE", undefined, { token: adminToken }))).status).toBe(200);
    expect((await centres.DELETE(jsonRequest(`/api/admin/centres?id=${c.id}`, "DELETE", undefined, { token: adminToken }))).status).toBe(404);
  });

  it("rejects a bad phone number and tips containing diagnostic words", async () => {
    expect((await centres.POST(jsonRequest("/api/admin/centres", "POST", { ...centre, phone: "call us!" }, { token: adminToken }))).status).toBe(422);
    const tip = { topic: "sleep", lang: "en", text: "Keep the same short bedtime routine.", source: "test", isDemo: true };
    const ok = await tips.POST(jsonRequest("/api/admin/tips", "POST", tip, { token: adminToken }));
    expect(ok.status).toBe(201);
    created.tips.push((await ok.json()).item.id);
    expect((await tips.POST(jsonRequest("/api/admin/tips", "POST", { ...tip, text: "This is abnormal for his age." }, { token: adminToken }))).status).toBe(422);
  });

  it("lists centres including unverified ones", async () => {
    const { centres: list } = await (await centres.GET(jsonRequest("/api/admin/centres", "GET", undefined, { token: adminToken }))).json();
    expect(list.some((c: { name: string }) => c.name === "Demo CDC LB Nagar")).toBe(true);
  });
});
