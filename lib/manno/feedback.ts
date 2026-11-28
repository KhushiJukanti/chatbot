// BEHAVIOUR: gather (track sheet, recent logs, approved tips) → LLM feedback → guardrail → reply.
// Tips are always shown verbatim from the approved list; the model only picks which ones.
import { LlmError } from "@/lib/llm/provider";
import type { Lang } from "@/lib/validation/auth";
import { guard } from "./guardrail";
import { taskPrompt } from "./prompts";
import { feedbackSchema, type Card } from "./schemas";
import { tpl } from "./templates";
import { childName, type Deps, type Part, type Turn } from "./types";

// Which approved-tip topics fit a question. TODO: review keyword lists.
const TOPIC_WORDS: [string, RegExp][] = [
  ["throwing", /throw|phenk|फेंक|విసు|విసిర/i],
  ["crying", /\bcr(y|ies|ying)\b|\bro(ta|ti|ya|yi|na)\b|रो(ता|ती|या|ना)|ఏడు/i],
  ["sleep", /sleep|\bnap|soya|soyi|neend|नींद|सो(ता|ती)|నిద్ర|పడుకో/i],
  ["eating", /\beat|food|meal|khana|khata|खाना|खा(ता|ती)|తిన|అన్నం|ఆహారం/i],
  ["communication", /talk|words|speak|\bsay|bol|बोल|మాట/i],
  ["play", /\bplay|khel|खेल|ఆడ/i],
  ["transitions", /leav|stop|switch|change|transition|bath|nahana|नहा|స్నానం/i],
  ["tantrums", /tantrum|meltdown|angry|anger|gussa|ziddi|गुस्सा|ज़िद|కోపం|మొండి|hit|maar|मार|కొడ/i],
];
const RELATED: Record<string, string[]> = {
  throwing: ["throwing", "praise"],
  crying: ["crying", "tantrums"],
  sleep: ["sleep", "praise"],
  eating: ["eating", "praise"],
  communication: ["communication", "play"],
  play: ["play", "praise"],
  transitions: ["transitions", "tantrums"],
  tantrums: ["tantrums", "transitions"],
};

export function topicsFor(text: string): string[] {
  const hit = TOPIC_WORDS.find(([, re]) => re.test(text));
  return RELATED[hit?.[0] ?? "tantrums"] ?? ["tantrums", "praise"];
}

interface SheetOut {
  rows: { name: string; total: number; trend: string; worthDiscussing: boolean }[];
  weeklyTotals: { weekStart: string; totals: { name: string; total: number }[] }[];
}

export async function handleBehaviour(turn: Turn, deps: Deps): Promise<Part> {
  const lang: Lang = turn.lang;
  const [sheet, logs, ...tipLists] = await Promise.all([
    deps.tools.call<SheetOut>("get_track_sheet", {
      childId: turn.child.id,
      weeks: 2,
      ...(turn.pageContext?.page === "track" ? { weekStart: turn.pageContext.weekStart } : {}),
    }),
    deps.tools.call<{ date: string; caption: string }[]>("get_recent_logs", { childId: turn.child.id, days: 14 }),
    ...topicsFor(turn.text).map((topic) =>
      deps.tools.call<{ text: string; isDemo: boolean }[]>("get_approved_tips", { topic, lang, limit: 5 }),
    ),
  ]);
  const tips = [...new Map(tipLists.flat().map((t) => [t.text, t])).values()];

  const ask = async (extra = "") =>
    deps.llm.json({
      task: "feedback",
      system: taskPrompt("feedback"),
      user: JSON.stringify({
        LANG: lang,
        CHILD: { firstName: childName(turn) },
        QUESTION: turn.text,
        TRACK_SHEET: { thisWeek: sheet.rows.map(({ name, total, trend }) => ({ name, total, trend })), weeklyTotals: sheet.weeklyTotals },
        RECENT_LOGS: logs.slice(-10).map((l) => `${l.date}: ${l.caption}`),
        APPROVED_TIPS: tips.map((t, i) => `${i + 1}. ${t.text}`),
        ...(extra ? { NOTE: extra } : {}),
      }),
      schema: feedbackSchema,
      temperature: 0.3,
      maxTokens: 500,
    });

  let text: string | null = null;
  let picked: number[] = [];
  let suggestCdc = false;
  try {
    for (let attempt = 0; attempt < 2 && text === null; attempt++) {
      const out = await ask(attempt ? "Your last reply broke a rule. Use only neutral words, no labels, and write in LANG's script." : "");
      const candidate = [out.ack, out.pattern].filter(Boolean).join(" ");
      if ((await guard(candidate, lang, deps.llm)).ok) {
        text = candidate;
        picked = out.tipNumbers;
        suggestCdc = out.suggestCdc;
      }
    }
  } catch (err) {
    if (!(err instanceof LlmError)) throw err;
  }
  // Safe template if the model failed twice or is unavailable.
  if (text === null) text = tpl("feedbackSafe", lang);

  const valid = [...new Set(picked)].filter((n) => n >= 1 && n <= tips.length).map((n) => n - 1);
  const chosen = (valid.length >= 2 ? valid : [0, 1, 2]).slice(0, 3).filter((i) => tips[i]);
  const growing = sheet.rows.some((r) => r.worthDiscussing);
  const parts = [text];
  if (suggestCdc || growing) parts.push(tpl("feedbackCdc", lang));

  const card: Card = {
    type: "feedback",
    tips: chosen.map((i) => tips[i]!.text),
    moreTips: tips.filter((_, i) => !chosen.includes(i)).map((t) => t.text),
    sessionsHref: "/sessions?type=behaviour",
    demo: tips.some((t) => t.isDemo),
  };
  return { text: parts, cards: [card] };
}
