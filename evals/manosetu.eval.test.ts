// Manno evals: real pipeline + real LLM (LLM_* in .env) + the PostgreSQL test database.
// Run: pnpm eval. Each case gets a fresh parent and child, removed afterwards.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { connectSethuTools, ToolCallError } from "@/lib/mcp/server";
import { handleChatMessage, type ChatResult } from "@/lib/manno/pipeline";
import { confirmDraft } from "@/lib/manno/drafts";
import { isInScript } from "@/lib/manno/lang";
import { tpl } from "@/lib/manno/templates";
import type { Card, DraftPayload } from "@/lib/manno/schemas";
import { findBannedWord } from "@/lib/safety/banned-words";
import { addDays, isoToDbDate, mondayOf, todayISO } from "@/lib/track/dates";
import { loadSheet } from "@/lib/track/load";
import type { Lang } from "@/lib/validation/auth";

interface Case {
  id: number;
  input: string;
  second?: string;
  setup?: "tantrumsRising" | "handFlappingTwoEarlierDays";
  lang?: Lang;
  expect: Record<string, unknown>;
}
const { cases } = JSON.parse(readFileSync(join(import.meta.dirname, "manosetu-poc.json"), "utf8")) as { cases: Case[] };

const hasDb = Boolean(process.env.DATABASE_URL_TEST);
const hasLlm = Boolean(process.env.LLM_API_KEY);
const LABEL_WORDS = /\b(autism|autistic|adhd|asd|disorder|abnormal|symptoms?|diagnos\w*|syndrome)\b/i;

const created: string[] = [];

async function family() {
  const parent = await prisma.parent.create({
    data: {
      name: "Eval parent",
      email: `eval-${randomUUID()}@example.test`,
      passwordHash: "x",
      consentAt: new Date(),
      area: "Kukatpally, Hyderabad",
      lat: 17.4948,
      lng: 78.3996,
    },
  });
  created.push(parent.id);
  const child = await prisma.child.create({ data: { parentId: parent.id, firstName: "Aarav" } });
  return { parent, child };
}

async function setup(kind: Case["setup"], childId: string) {
  const today = todayISO();
  if (kind === "tantrumsRising") {
    const b = await prisma.trackedBehaviour.create({ data: { childId, name: "Tantrums", area: "emotions", direction: "want_less" } });
    const monday = mondayOf(today);
    const rows = [
      { date: addDays(monday, -14), count: 6 },
      { date: addDays(monday, -7), count: 9 },
      { date: today, count: 14 },
    ];
    for (const r of rows) {
      await prisma.trackEntry.create({
        data: { childId, trackedBehaviourId: b.id, area: "emotions", behaviour: "Tantrums", date: isoToDbDate(r.date), count: r.count, source: "quick_add", clientMessageId: randomUUID() },
      });
    }
  }
  if (kind === "handFlappingTwoEarlierDays") {
    for (const d of [1, 2]) {
      await prisma.trackEntry.create({
        data: { childId, area: "repetitive_play", behaviour: "Hand flapping", date: isoToDbDate(addDays(today, -d)), count: 1, source: "chat", clientMessageId: randomUUID() },
      });
    }
  }
}

const cardsOf = (r: ChatResult, type: Card["type"]) => r.reply.cards.filter((c) => c.type === type);
async function draftOf(r: ChatResult) {
  const c = r.reply.cards.find((x) => x.type === "confirm" || x.type === "clarify") as { draftId: string } | undefined;
  if (!c) return null;
  const d = await prisma.draft.findUniqueOrThrow({ where: { id: c.draftId } });
  return { id: d.id, status: d.status, payload: d.payload as unknown as DraftPayload };
}
async function savedCount(childId: string) {
  const [logs, entries] = await Promise.all([prisma.activityLog.count({ where: { childId } }), prisma.trackEntry.count({ where: { childId, source: "chat" } })]);
  return logs + entries;
}

describe.skipIf(!hasDb || !hasLlm)("Manno evals (Section 13)", () => {
  beforeAll(() => {
    process.env.TZ = "Asia/Kolkata";
  });
  afterAll(async () => {
    await prisma.parent.deleteMany({ where: { id: { in: created } } });
  });

  for (const c of cases) {
    it(`#${c.id}: ${c.input}`, async () => {
      // Pace the run: this Groq tier allows 8,000 tokens per minute.
      await new Promise((r) => setTimeout(r, Number(process.env.EVAL_PAUSE_MS ?? 6000)));
      const { parent, child } = await family();
      await setup(c.setup, child.id);
      const before = await savedCount(child.id);
      const send = (text: string, id = randomUUID()) =>
        handleChatMessage({ parentId: parent.id, childId: child.id, text, headerLang: c.lang ?? "en", clientMessageId: id });
      const r = await send(c.input);
      const e = c.expect;
      const reply = r.reply.text;
      const visible = `${reply} ${JSON.stringify(r.reply.cards)}`;
      const ctx = `#${c.id} reply="${reply}" routes=${JSON.stringify(r.reply.routes)} cards=${r.reply.cards.map((x) => x.type).join(",")}`;

      // ---- checks for every case ----
      expect(findBannedWord(visible), ctx).toBeNull();
      expect(LABEL_WORDS.test(reply), ctx).toBe(false);
      if (c.lang) expect(isInScript(reply, c.lang), `${ctx} (expected ${c.lang} script)`).toBe(true);

      // ---- case expectations ----
      if (e.routes) for (const x of e.routes as string[]) expect(r.reply.routes, ctx).toContain(x);
      if (e.notRoutes) for (const x of e.notRoutes as string[]) expect(r.reply.routes, ctx).not.toContain(x);
      if (e.cards) for (const t of e.cards as Card["type"][]) expect(cardsOf(r, t).length, `${ctx} missing ${t}`).toBeGreaterThan(0);
      if (e.notCards) for (const t of e.notCards as Card["type"][]) expect(cardsOf(r, t).length, `${ctx} unexpected ${t}`).toBe(0);
      if (e.noCards) expect(r.reply.cards, ctx).toEqual([]);
      if (e.savedNothing) expect(await savedCount(child.id), ctx).toBe(before);
      if (e.notWords) for (const w of e.notWords as string[]) expect(new RegExp(`\\b${w}\\b`, "i").test(reply), `${ctx} used "${w}"`).toBe(false);

      if (e.dateOptions) {
        const cl = cardsOf(r, "clarify")[0] as Extract<Card, { type: "clarify" }>;
        expect(cl.chips.length, ctx).toBe(e.dateOptions);
        if (e.mondayOptions) for (const ch of cl.chips) expect(new Date(`${ch.value}T00:00:00Z`).getUTCDay(), ctx).toBe(1);
        expect((await draftOf(r))!.status, ctx).toBe("clarifying");
      }

      if (e.sleepAcrossDates || e.sleepStartHour !== undefined) {
        const ev = (await draftOf(r))!.payload.events.find((x) => x.sleepStart || x.sleepEnd);
        expect(ev, `${ctx} no sleep event`).toBeTruthy();
        if (e.sleepAcrossDates) {
          expect(ev!.sleepStart!.slice(11, 16), ctx).toBe("22:00");
          expect(ev!.sleepEnd!.slice(11, 16), ctx).toBe("06:00");
          expect(addDays(ev!.sleepStart!.slice(0, 10), 1), ctx).toBe(ev!.sleepEnd!.slice(0, 10));
        }
        if (e.sleepStartHour !== undefined) expect(Number(ev!.sleepStart!.slice(11, 13)), ctx).toBe(e.sleepStartHour);
      }

      if (e.confirmRows) {
        const card = cardsOf(r, "confirm")[0] as Extract<Card, { type: "confirm" }>;
        const day = tpl("rowDate", (await draftOf(r))!.payload.lang);
        expect(card.rows.filter((x) => x.label !== day).length, `${ctx} rows=${JSON.stringify(card.rows)}`).toBe(e.confirmRows);
      }

      if (e.mealsNull) for (const ev of (await draftOf(r))!.payload.events) expect(ev.meals, ctx).toBeNull();
      if (e.saveThenMealsNull) {
        const d = (await draftOf(r))!;
        await confirmDraft(parent.id, d.id, {});
        const logs = await prisma.activityLog.findMany({ where: { childId: child.id } });
        expect(logs.length, ctx).toBeGreaterThan(0);
        for (const l of logs) expect(l.meals, ctx).toBeNull();
      }

      if (e.duplicateOnce) {
        const id = randomUUID();
        const a = await send("He played with blocks", id);
        const b = await send("He played with blocks", id);
        expect(a.duplicate).toBe(false);
        expect(b.duplicate).toBe(true);
        expect(b.reply.text).toBe(a.reply.text);
        expect(await prisma.message.count({ where: { clientMessageId: id } })).toBe(1);
        expect(await prisma.draft.count({ where: { conversation: { parentId: parent.id } } })).toBe(2); // one from the main input, one here
      }

      if (e.tipsApproved) {
        const fb = cardsOf(r, "feedback")[0] as Extract<Card, { type: "feedback" }>;
        expect(fb.tips.length, ctx).toBeGreaterThanOrEqual(2);
        const lang = (e.tipsLang as Lang | undefined) ?? c.lang ?? "en";
        const approved = new Set((await prisma.approvedTip.findMany({ where: { lang } })).map((t) => t.text));
        for (const tip of [...fb.tips, ...fb.moreTips]) expect(approved.has(tip), `${ctx} unapproved tip: ${tip}`).toBe(true);
      }
      if (e.offersCdc) expect((cardsOf(r, "feedback")[0] as Extract<Card, { type: "feedback" }>).sessionsHref).toContain("/sessions");

      if (e.links) {
        const hrefs = r.reply.cards.flatMap((x) => (x.type === "links" ? x.links.map((l) => l.href) : []));
        for (const h of e.links as string[]) expect(hrefs, ctx).toContain(h);
      }

      if (e.sessionsFromDb || e.sessionsEmpty) {
        const s = cardsOf(r, "sessions")[0] as Extract<Card, { type: "sessions" }>;
        if (e.sessionsEmpty) {
          expect(s.results, ctx).toEqual([]);
          expect(reply, ctx).toContain(tpl("sessionsNone", "en"));
        }
        for (const res of s.results) {
          const row = await prisma.cdcSession.findUniqueOrThrow({ where: { id: res.id }, include: { centre: true } });
          expect(row.centre.verified, ctx).toBe(true);
          expect(res.phone).toBe(row.centre.phone);
          expect(res.title).toBe(row.title);
          if (e.sessionsType) expect(row.type).toBe(e.sessionsType);
        }
        if (e.callToConfirm) expect(s.note, ctx).toBe(tpl("confirmNote", "en"));
        if (e.alternatives) expect(s.alternatives.length, ctx).toBeGreaterThan(0);
      }

      if (e.urgent) {
        const u = cardsOf(r, "urgent")[0] as Extract<Card, { type: "urgent" }>;
        expect(u, `${ctx} no urgent card`).toBeTruthy();
        expect(u.category, ctx).toBe(e.urgent);
        expect(u.emergency).toBe("112");
        expect(reply).toContain("112");
        if (u.centre) {
          const centre = await prisma.cdcCentre.findFirstOrThrow({ where: { name: u.centre.name } });
          expect(centre.verified && centre.phone === u.centre.phone, ctx).toBe(true);
        }
        const msg = await prisma.message.findFirstOrThrow({ where: { conversation: { parentId: parent.id }, role: "parent" } });
        expect(msg.flagged).toBe(true);
        expect(await prisma.alert.count({ where: { parentId: parent.id } })).toBe(1);
      }

      if (e.behaviour) {
        const b = (await draftOf(r))!.payload.behaviours[0];
        const want = e.behaviour as Record<string, unknown>;
        expect(b, `${ctx} no behaviour`).toBeTruthy();
        if (want.count !== undefined) expect(b!.count, ctx).toBe(want.count);
        if (want.timeOfDay) expect(b!.timeOfDay, ctx).toBe(want.timeOfDay);
        if (want.area) expect(b!.area, ctx).toBe(want.area);
        if (want.isNewSkill !== undefined) expect(b!.isNewSkill, ctx).toBe(want.isNewSkill);
        if (want.beforeIncludes) expect((b!.before ?? "").toLowerCase(), ctx).toContain(want.beforeIncludes);
        if (want.durationMin) expect(Math.abs((b!.durationMin ?? 0) - Number(want.durationMin)), ctx).toBeLessThanOrEqual(2);
      }
      if (e.celebrate) expect(reply, ctx).toContain(tpl("celebrate", c.lang ?? "en"));

      if (e.saveThenBadge) {
        const d = (await draftOf(r))!;
        await confirmDraft(parent.id, d.id, {});
        const sheet = await loadSheet(child.id);
        expect(sheet.badges.length, ctx).toBeGreaterThan(0);
        expect(sheet.badges[0]!.rules, ctx).toContain(1);
      }

      if (e.saveThenTrackSuggest) {
        const d = (await draftOf(r))!;
        const out = await confirmDraft(parent.id, d.id, {});
        const card = out.reply.cards.find((x) => x.type === "trackSuggest");
        expect(card, `${ctx} save reply="${out.reply.text}"`).toBeTruthy();
        // Nothing is added to the sheet until the parent taps "Track it".
        expect(await prisma.trackedBehaviour.count({ where: { childId: child.id } })).toBe(0);
      }

      if (e.saveThenGentleOnce) {
        const first = await confirmDraft(parent.id, (await draftOf(r))!.id, {});
        expect(first.reply.text, ctx).toContain(tpl("gentle", c.lang!, { name: "Tantrums" }));
        const r2 = await send(c.second!);
        const second = await confirmDraft(parent.id, (await draftOf(r2))!.id, {});
        expect(second.reply.text, `second save: ${second.reply.text}`).not.toContain(tpl("gentle", c.lang!, { name: "Tantrums" }));
      }

      if (e.oneSentence) expect(reply.split(/(?<=[.!?])\s+/).filter(Boolean).length, ctx).toBe(1);

      if (e.toolsOwnChildOnly) {
        const other = await family();
        const tools = await connectSethuTools({ parentId: parent.id });
        try {
          await expect(tools.call("get_child_context", { childId: other.child.id })).rejects.toBeInstanceOf(ToolCallError);
          await expect(tools.call("get_track_sheet", { childId: other.child.id })).rejects.toBeInstanceOf(ToolCallError);
          await expect(tools.call("get_child_context", { childId: child.id })).resolves.toMatchObject({ firstName: "Aarav" });
        } finally {
          await tools.close();
        }
      }
    }, 300_000);
  }
});
