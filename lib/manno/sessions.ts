// SESSIONS: fill slots (deterministic first, LLM for the rest) → search the directory via MCP → card.
import { LlmError } from "@/lib/llm/provider";
import { resolveArea } from "@/lib/cdc/areas";
import { whenRange } from "@/lib/cdc/search";
import { DEFAULT_RADIUS_KM, MAX_RADIUS_KM } from "@/lib/validation/cdc";
import { loadPrompt } from "./prompts";
import { slotsSchema, type Card, type Slots } from "./schemas";
import { tpl } from "./templates";
import type { Deps, Part, Turn } from "./types";

const TYPE_WORDS: [Slots["type"] & string, RegExp][] = [
  ["occupational", /\bot\b|occupational|ऑक्यूपेशनल|ఆక్యుపేషనల్/i],
  ["speech", /speech|bolne|बोलने|మాటల|స్పీచ్/i],
  ["physio", /physio|फ़िज़ियो|ఫిజియో/i],
  ["assessment", /assessment|evaluation|check-?up|असेसमेंट|అసెస్‌మెంట్/i],
  ["parent_training", /parent training|parenting|workshop|माता-पिता/i],
  ["behaviour", /behaviou?r|व्यवहार|ప్రవర్తన/i],
  ["group_play", /group play|play group|playgroup/i],
  ["special_education", /special education|special ed/i],
];
const WHEN_WORDS: [NonNullable<Slots["when"]>, RegExp][] = [
  ["next_week", /next week|agle hafte|अगले हफ़्ते|వచ్చే వారం/i],
  ["this_week", /this week|is hafte|इस हफ़्ते|ఈ వారం/i],
  ["weekends", /weekend|saturday|sunday|shanivar|ravivar|वीकेंड|శనివారం|ఆదివారం|వారాంతం/i],
];

export function deterministicSlots(text: string): Partial<Slots> {
  const place = resolveArea(text);
  return {
    area: place?.name ?? null,
    nearMe: /\b(near me|nearby|near by|paas mein|aas paas)\b|దగ్గర/i.test(text),
    type: TYPE_WORDS.find(([, re]) => re.test(text))?.[0] ?? null,
    when: WHEN_WORDS.find(([, re]) => re.test(text))?.[0] ?? null,
    mode: /\bonline\b|ऑनलाइन|ఆన్‌లైన్/i.test(text) ? "online" : /in person|in-person/i.test(text) ? "in_person" : null,
  };
}

interface ToolResults {
  origin: { label: string; source: string } | null;
  areaNotFound: boolean;
  results: Extract<Card, { type: "sessions" }>["results"];
}

export async function handleSessions(turn: Turn, deps: Deps): Promise<Part> {
  const det = deterministicSlots(turn.text);
  let llmSlots: Partial<Slots> = {};
  try {
    llmSlots = await deps.llm.json({
      task: "slots",
      system: loadPrompt("sessions-slots"),
      user: JSON.stringify({ MESSAGE: turn.text }),
      schema: slotsSchema,
      temperature: 0,
      maxTokens: 300,
    });
  } catch (err) {
    if (!(err instanceof LlmError)) throw err;
  }
  const pending = turn.state.pendingSessions ?? {};
  const pick = <K extends keyof Slots>(k: K) => det[k] || llmSlots[k] || pending[k] || null;
  const slots = {
    area: det.area || (llmSlots.area && resolveArea(llmSlots.area)?.name) || llmSlots.area || pending.area || null,
    type: pick("type"),
    when: pick("when"),
    language: pick("language"),
    mode: pick("mode"),
  };

  // Where to search: a named area, else the parent's saved location, else their saved area, else ask.
  const where: Record<string, unknown> = slots.area
    ? { area: slots.area }
    : turn.parent.lat !== null && turn.parent.lng !== null
      ? { lat: turn.parent.lat, lng: turn.parent.lng }
      : turn.parent.area
        ? { area: turn.parent.area }
        : {};
  if (!Object.keys(where).length) {
    turn.state.pendingSessions = { type: slots.type, when: slots.when, language: slots.language, mode: slots.mode };
    return { text: [tpl("askArea", turn.lang)], cards: [] };
  }
  turn.state.pendingSessions = null;

  const range = whenRange(slots.when ?? "any", turn.now.toISODate()!);
  const out = await deps.tools.call<ToolResults>("search_cdc_sessions", {
    ...where,
    radiusKm: DEFAULT_RADIUS_KM,
    ...(slots.type ? { type: slots.type } : {}),
    ...(slots.language ? { language: slots.language } : {}),
    ...(slots.mode ? { mode: slots.mode } : {}),
    from: range.from,
    to: range.to,
    ...(range.days ? { days: range.days } : {}),
    limit: 10,
  });

  const qs = (over: Record<string, string | null | undefined>) => {
    const base: Record<string, string | null | undefined> = {
      area: typeof where.area === "string" ? where.area : undefined,
      lat: typeof where.lat === "number" ? String(where.lat) : undefined,
      lng: typeof where.lng === "number" ? String(where.lng) : undefined,
      type: slots.type,
      when: slots.when,
      lang: slots.language,
      mode: slots.mode,
      ...over,
    };
    const p = new URLSearchParams(Object.entries(base).filter((e): e is [string, string] => Boolean(e[1])));
    return `/sessions${p.size ? `?${p}` : ""}`;
  };

  const place = out.origin?.source === "area" ? out.origin.label : null;
  const n = out.results.length;
  const text = n
    ? tpl("sessionsFound", turn.lang, { n, near: place ? tpl("nearPlace", turn.lang, { place }) : "" })
    : tpl("sessionsNone", turn.lang);
  const card: Card = {
    type: "sessions",
    results: out.results.slice(0, 3),
    total: n,
    seeAllHref: qs({}),
    note: tpl("confirmNote", turn.lang),
    alternatives: n
      ? []
      : [
          { label: tpl("altAnyDay", turn.lang), href: qs({ when: null }) },
          { label: tpl("altWider", turn.lang), href: qs({ radius: String(MAX_RADIUS_KM) }) },
          { label: tpl("altAllTypes", turn.lang), href: qs({ type: null, mode: null, lang: null }) },
        ],
  };
  return { text: [text], cards: [card] };
}
