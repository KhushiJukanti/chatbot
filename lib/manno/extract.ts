// ACTIVITY: extract → resolve dates and times → draft (clarify or confirm). Nothing is saved here.
import type { DateTime } from "luxon";
import { LlmError } from "@/lib/llm/provider";
import { resolveDay, resolveSleep, type DayResolution } from "@/lib/time-resolver";
import { clarifyCard, confirmCard } from "./cards";
import { taskPrompt } from "./prompts";
import { extractionSchema, type DraftBehaviour, type DraftEvent, type DraftPayload, type Extraction, type Question } from "./schemas";
import { tpl } from "./templates";
import { behaviourKey } from "@/lib/track/names";
import type { Deps, Part, Turn } from "./types";

export const minFieldConfidence = () => Number(process.env.FIELD_MIN_CONFIDENCE || 0.7);
const MAX_QUESTIONS = 2;

// Meals are only recorded when the parent actually talked about eating (Rule: null = unknown, never 0).
const MEAL_WORDS =
  /\b(meal|meals|ate|eat|eaten|eating|breakfast|lunch|dinner|snack|food|khana|khaya|khayi|nashta|roti|rotis|chawal|rice|dal|milk|doodh)\b|खाना|खाया|नाश्ता|रोटी|భోజనం|తిన్నాడు|తిన్నది|టిఫిన్|అన్నం|తిండి/i;

interface ChildContext {
  firstName: string;
  trackedBehaviours: { name: string; area: string; direction: string }[];
}

export async function extract(turn: Turn, deps: Deps, ctx: ChildContext): Promise<Extraction | null> {
  try {
    return await deps.llm.json({
      task: "extract",
      system: taskPrompt("extract"),
      user: JSON.stringify({
        CHILD: { firstName: ctx.firstName, trackedBehaviours: ctx.trackedBehaviours.map((b) => b.name) },
        TODAY: turn.now.toISODate(),
        MESSAGE: turn.text,
      }),
      schema: extractionSchema,
      temperature: 0,
      maxTokens: 900,
    });
  } catch (err) {
    if (err instanceof LlmError) return null;
    throw err;
  }
}

function dayFor(text: string | null, messageDay: DayResolution, now: DateTime): DayResolution {
  if (text) {
    const own = resolveDay(text, now);
    if (own.kind !== "none") return own;
  }
  return messageDay;
}


/** Pure: turns a validated extraction into a draft payload with any questions still to ask. */
export function buildDraft(x: Extraction, turn: Turn, tracked: { name: string }[], opts: { forceSafety?: boolean } = {}): DraftPayload {
  const today = turn.now.toISODate()!;
  const messageDay = resolveDay(turn.text, turn.now);
  const questions: Question[] = [];
  let dateQuestion: Question | null = null;

  const pickDate = (d: DayResolution): string | null => {
    if (d.kind === "date") return d.date > today ? null : d.date;
    if (d.kind === "none") return today;
    // Ambiguous ("kal", a weekday) or in the future: ask, never guess.
    if (!dateQuestion) {
      const options = d.kind === "ambiguous" ? d.options : [turn.now.minus({ days: 1 }).toISODate()!, today];
      dateQuestion = { field: "date", options: [...new Set(options)].filter((o) => o <= today) };
    }
    return null;
  };

  const events: DraftEvent[] = x.events.map((e) => {
    const day = dayFor(e.dateText, messageDay, turn.now);
    const hasSleepTimes = Boolean(e.sleepStart || e.sleepEnd);
    let date = pickDate(day);
    let sleepStart: string | null = null;
    let sleepEnd: string | null = null;
    if (hasSleepTimes && (day.kind === "date" || day.kind === "none")) {
      const s = resolveSleep({ start: e.sleepStart, end: e.sleepEnd, text: turn.text }, day, turn.now);
      sleepStart = s.start?.toISO() ?? null;
      sleepEnd = s.end?.toISO() ?? null;
      date = s.startDate ?? date;
    }
    const mealsMentioned = MEAL_WORDS.test(turn.text);
    return {
      caption: e.caption,
      tags: e.tags,
      activities: e.activities,
      mood: e.mood,
      sleepText: e.sleepText,
      sleepStart,
      sleepEnd,
      sleepStartHm: e.sleepStart,
      sleepEndHm: e.sleepEnd,
      meals: mealsMentioned ? e.meals : null,
      mealText: mealsMentioned ? e.mealText : null,
      date,
    };
  });

  // "10 min roya": if the model missed a stated duration and there is only one behaviour, read it from the text.
  const statedMinutes = /(\d{1,3})\s*(min|mins|minute|minutes|मिनट|నిమిషాలు|నిమిషాల)/i.exec(turn.text);
  const behaviours: DraftBehaviour[] = x.behaviours.map((b, i) => {
    const day = dayFor(b.dateText, messageDay, turn.now);
    const match =
      tracked.find((t) => b.trackedName && behaviourKey(t.name) === behaviourKey(b.trackedName)) ??
      tracked.find((t) => behaviourKey(t.name) === behaviourKey(b.behaviour));
    const conf = b.confidence.count ?? 1;
    // Ask about a count only when the parent gave one above 1 and the model is unsure of it; never for a positive first.
    if (b.count !== null && b.count > 1 && !b.isNewSkill && conf < minFieldConfidence()) {
      questions.push({ field: "count", behaviourIndex: i, options: [...new Set([1, b.count, Math.max(b.count, 3)])].sort((a, c) => a - c) });
    }
    return {
      area: opts.forceSafety ? "safety" : b.area,
      behaviour: b.behaviour,
      trackedBehaviourId: null, // resolved inside save_activity_log, never taken from the model
      trackedName: match?.name ?? null,
      count: b.count ?? 1,
      timeOfDay: b.timeOfDay,
      intensity: b.intensity,
      durationMin: b.durationMin ?? (statedMinutes && x.behaviours.length === 1 ? Math.min(Number(statedMinutes[1]), 600) : null),
      before: b.before,
      after: b.after,
      isNewSkill: b.isNewSkill,
      isLostSkill: b.isLostSkill,
      date: pickDate(day),
      addToTrack: true,
    };
  });

  const all = [...(dateQuestion ? [dateQuestion] : []), ...questions].slice(0, MAX_QUESTIONS);
  return {
    childId: turn.child.id,
    lang: turn.lang,
    originalText: turn.text,
    messageClientId: turn.messageClientId,
    events,
    behaviours,
    questions: all,
    asked: 0,
  };
}

/** Applies a clarify answer to the first open question. */
export function applyAnswer(p: DraftPayload, value: string, now: DateTime): DraftPayload {
  const [q, ...rest] = p.questions;
  if (!q) return p;
  if (q.field === "date") {
    if (!q.options.includes(value)) throw new Error("Not one of the offered dates");
    return {
      ...p,
      events: p.events.map((e) => {
        if (e.date) return e;
        if (!e.sleepStartHm && !e.sleepEndHm) return { ...e, date: value };
        const s = resolveSleep({ start: e.sleepStartHm, end: e.sleepEndHm, text: p.originalText }, { kind: "date", date: value, marker: "answer" }, now);
        return { ...e, date: s.startDate ?? value, sleepStart: s.start?.toISO() ?? null, sleepEnd: s.end?.toISO() ?? null };
      }),
      behaviours: p.behaviours.map((b) => (b.date ? b : { ...b, date: value })),
      questions: rest,
      asked: p.asked + 1,
    };
  }
  const n = Number(value);
  if (!q.options.includes(n)) throw new Error("Not one of the offered counts");
  return {
    ...p,
    behaviours: p.behaviours.map((b, i) => (i === q.behaviourIndex ? { ...b, count: n } : b)),
    questions: rest,
    asked: p.asked + 1,
  };
}

/** The ACTIVITY branch of the pipeline. */
export async function handleActivity(turn: Turn, deps: Deps, opts: { forceSafety?: boolean } = {}): Promise<Part> {
  const ctx = await deps.tools.call<ChildContext>("get_child_context", { childId: turn.child.id });
  const x = await extract(turn, deps, ctx);
  if (!x || (x.events.length === 0 && x.behaviours.length === 0)) {
    return opts.forceSafety ? { text: [], cards: [] } : { text: [tpl("notUnderstood", turn.lang)], cards: [] };
  }
  const payload = buildDraft(x, turn, ctx.trackedBehaviours, opts);
  const celebrate = payload.behaviours.some((b) => b.isNewSkill);
  const text = celebrate ? [tpl("celebrate", turn.lang)] : [];

  if (payload.questions.length) {
    const draftId = await deps.createDraft(payload, "clarifying");
    const card = clarifyCard(draftId, payload)!;
    return { text: [...text, card.type === "clarify" ? card.question : ""], cards: [card] };
  }
  const draftId = await deps.createDraft(payload, "confirming");
  return { text: [...text, tpl("confirm", turn.lang)], cards: [confirmCard(draftId, payload)] };
}
