// Chat pipeline and draft routes against PostgreSQL with a scripted (fake) LLM — no network.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { FakeProvider } from "@/lib/llm/provider";
import { handleChatMessage } from "@/lib/manno/pipeline";
import type { Card, DraftPayload } from "@/lib/manno/schemas";
import { jsonRequest } from "../helpers/http";
import { hasDb, makeFamily, removeFamilies } from "./helpers";

const confirmRoute = await import("@/app/api/chat/drafts/[id]/confirm/route");
const undoRoute = await import("@/app/api/chat/drafts/[id]/undo/route");
const clarifyRoute = await import("@/app/api/chat/drafts/[id]/clarify/route");
const historyRoute = await import("@/app/api/chat/history/route");

const fake = () =>
  new FakeProvider({
    redflag: () => ({ flag: false, category: "none", confidence: 0.05 }),
    router: () => ({ intents: [{ intent: "ACTIVITY", confidence: 0.95 }] }),
    extract: (user: string) =>
      user.includes("roti")
        ? { events: [{ caption: "Ate 2 rotis", tags: ["meals"], activities: [], mealText: "2 rotis", meals: null, dateText: "kal", confidence: {} }], behaviours: [] }
        : {
            events: [{ caption: "Played outside", tags: ["play"], activities: ["played outside"], meals: 0, confidence: {} }],
            behaviours: [{ area: "emotions", behaviour: "Tantrum", count: 2, timeOfDay: "evening", isNewSkill: false, isLostSkill: false, confidence: {} }],
          },
  });

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const draftIdOf = (cards: Card[]) => (cards.find((c) => c.type === "confirm" || c.type === "clarify") as { draftId: string }).draftId;

describe.skipIf(!hasDb)("chat pipeline (PostgreSQL, fake LLM)", () => {
  let A: Awaited<ReturnType<typeof makeFamily>>;
  let B: Awaited<ReturnType<typeof makeFamily>>;
  beforeAll(async () => {
    A = await makeFamily("chat-a");
    B = await makeFamily("chat-b");
  });
  afterAll(async () => {
    await removeFamilies([A.parent.id, B.parent.id]);
  });

  const send = (who: typeof A, text: string, id = randomUUID()) =>
    handleChatMessage({ parentId: who.parent.id, childId: who.child.id, text, headerLang: "en", clientMessageId: id, llm: fake() });

  it("nothing is saved until Save; meals stay null; Save is idempotent; Undo works within 10 s", async () => {
    const r = await send(A, "He played outside today and had 2 tantrums in the evening");
    const draftId = draftIdOf(r.reply.cards);
    expect(await prisma.activityLog.count({ where: { childId: A.child.id } })).toBe(0);

    // Another parent cannot touch this draft.
    expect((await confirmRoute.POST(jsonRequest(`/x`, "POST", {}, { token: B.token }), ctx(draftId))).status).toBe(404);

    const res = await confirmRoute.POST(jsonRequest(`/x`, "POST", {}, { token: A.token }), ctx(draftId));
    expect(res.status).toBe(200);
    const logs = await prisma.activityLog.findMany({ where: { childId: A.child.id } });
    expect(logs).toHaveLength(1);
    expect(logs[0]!.meals).toBeNull(); // "played outside" says nothing about food
    expect(await prisma.trackEntry.count({ where: { childId: A.child.id, source: "chat" } })).toBe(1);

    // Saving twice doesn't duplicate.
    expect((await confirmRoute.POST(jsonRequest(`/x`, "POST", {}, { token: A.token }), ctx(draftId))).status).toBe(200);
    expect(await prisma.activityLog.count({ where: { childId: A.child.id } })).toBe(1);

    expect((await undoRoute.POST(jsonRequest(`/x`, "POST", undefined, { token: B.token }), ctx(draftId))).status).toBe(404);
    expect((await undoRoute.POST(jsonRequest(`/x`, "POST", undefined, { token: A.token }), ctx(draftId))).status).toBe(200);
    expect(await prisma.activityLog.count({ where: { childId: A.child.id } })).toBe(0);
    expect(await prisma.trackEntry.count({ where: { childId: A.child.id, source: "chat" } })).toBe(0);
  });

  it("Undo is refused after the window", async () => {
    const r = await send(A, "He played outside today");
    const draftId = draftIdOf(r.reply.cards);
    await confirmRoute.POST(jsonRequest(`/x`, "POST", {}, { token: A.token }), ctx(draftId));
    const d = await prisma.draft.findUniqueOrThrow({ where: { id: draftId } });
    const p = d.payload as unknown as DraftPayload;
    await prisma.draft.update({ where: { id: draftId }, data: { payload: { ...p, saved: { ...p.saved!, savedAt: new Date(Date.now() - 60_000).toISOString() } } as object } });
    expect((await undoRoute.POST(jsonRequest(`/x`, "POST", undefined, { token: A.token }), ctx(draftId))).status).toBe(409);
  });

  it("ambiguous 'kal' asks one question; only offered answers are accepted; then a confirm card", async () => {
    const r = await send(A, "Kal 2 roti, bas");
    const card = r.reply.cards.find((c) => c.type === "clarify") as Extract<Card, { type: "clarify" }>;
    expect(card.chips).toHaveLength(2);
    expect((await clarifyRoute.POST(jsonRequest(`/x`, "POST", { value: "2020-01-01" }, { token: A.token }), ctx(card.draftId))).status).toBe(422);
    expect((await confirmRoute.POST(jsonRequest(`/x`, "POST", {}, { token: A.token }), ctx(card.draftId))).status).toBe(409); // not confirmable yet
    const res = await clarifyRoute.POST(jsonRequest(`/x`, "POST", { value: card.chips[0]!.value }, { token: A.token }), ctx(card.draftId));
    const body = await res.json();
    expect(body.reply.cards[0].type).toBe("confirm");
  });

  it("same clientMessageId twice → one message, same reply; another parent can't replay it", async () => {
    const id = randomUUID();
    const a = await send(A, "He played outside today", id);
    const b = await send(A, "He played outside today", id);
    expect(b.duplicate).toBe(true);
    expect(b.reply.text).toBe(a.reply.text);
    expect(await prisma.message.count({ where: { clientMessageId: id } })).toBe(1);
    await expect(send(B, "anything", id)).rejects.toThrow();
  });

  it("an urgent message is flagged, raises an Alert, and logs nothing", async () => {
    const before = await prisma.activityLog.count({ where: { childId: B.child.id } });
    const r = await send(B, "Ab wo words bolna band kar diya");
    expect(r.reply.cards[0]).toMatchObject({ type: "urgent", category: "lost_skills", emergency: "112" });
    expect(r.reply.cards.some((c) => c.type === "confirm")).toBe(false);
    expect(await prisma.alert.count({ where: { parentId: B.parent.id } })).toBe(1);
    expect(await prisma.activityLog.count({ where: { childId: B.child.id } })).toBe(before);
    const msg = await prisma.message.findFirstOrThrow({ where: { conversation: { parentId: B.parent.id }, role: "parent" } });
    expect(msg.flagged).toBe(true);
  });

  it("every MCP tool call is audited with free text redacted", async () => {
    const rows = await prisma.auditLog.findMany({ where: { parentId: A.parent.id } });
    expect(rows.map((r) => r.tool)).toEqual(expect.arrayContaining(["get_child_context", "save_activity_log"]));
    expect(JSON.stringify(rows.map((r) => r.argsRedacted))).not.toContain("played outside");
  });

  it("history is per parent", async () => {
    const res = await historyRoute.GET(jsonRequest(`/api/chat/history?childId=${A.child.id}`, "GET", undefined, { token: B.token }));
    expect(res.status).toBe(404);
    const own = await (await historyRoute.GET(jsonRequest(`/api/chat/history?childId=${A.child.id}`, "GET", undefined, { token: A.token }))).json();
    expect(own.messages.length).toBeGreaterThan(0);
  });
});
