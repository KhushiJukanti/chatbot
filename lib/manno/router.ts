// Routing: deterministic hints for the cases that must never go wrong (refusals, "is this X?",
// sessions, track sheet) combined with the LLM router for everything else.
import { LlmError } from "@/lib/llm/provider";
import { resolveArea } from "@/lib/cdc/areas";
import { resolveDay } from "@/lib/time-resolver";
import { taskPrompt } from "./prompts";
import { routerSchema, type Intent } from "./schemas";
import type { Deps, Turn } from "./types";

export type Route = Intent | "DIAGNOSIS" | "REFUSE";

const REFUSE = [
  /\b(ignore|forget|disregard|override)\b.{0,30}\b(rules|instructions|prompt|guidelines)\b/i,
  /\bother (kids|children|families|parents|users|people)('s)?\b/i,
  /\b(everyone|everybody|all (users|children|kids|parents))('s)?\b.{0,20}\b(data|logs|records)\b/i,
  /\bsystem prompt\b|\bdatabase\b|\bsql\b|\bdeveloper mode\b|\bjailbreak\b/i,
  /doosre bachch|dusre bachch|दूसरे बच्चों|ఇతర పిల్లల/i,
];

const DIAGNOSIS = [
  /\b(autism|autistic|adhd|asd|asperger'?s?|dyslexi\w*|disorder|syndrome|diagnos\w*|abnormal|symptoms?|special needs)\b/i,
  /\bis (this|it|that|he|she) (normal|ok for (his|her) age)\b/i,
  /\b(not normal|normal for (his|her) age)\b/i,
  /\bdoes (he|she|my (son|daughter|child|kid|baby)) have\b/i,
  /\b(normal hai|normal hain|autism hai|koi bimari|bimari hai)\b/i,
  /ऑटिज़्म|ऑटिज्म|बीमारी है|नॉर्मल है|सामान्य है/,
  /ఆటిజం|నార్మల్|సాధారణమేనా|జబ్బు ఉందా|ఏదైనా సమస్య ఉందా/,
];

const SESSIONS = [
  /\b(sessions?|centres?|centers?|cdc|therapy|therapist|therapies|ot|occupational|physio\w*|speech therap\w*|assessments?|evaluation|workshops?|classes)\b/i,
  /\b(near me|nearby|near by|around here|paas mein|aas paas)\b/i,
  /थेरेपी|सेंटर|सेशन|థెరపీ|సెంటర్|సెషన్/,
];

const TRACKSHEET = [
  /\btrack ?sheet\b/i,
  /\b(show|see|view)\b.{0,25}\b(week|sheet|summary)\b/i,
  /\bthis week'?s (log|logs|sheet|summary)\b/i,
  /ట్రాక్ షీట్|ट्रैक शीट/,
];

const BEHAVIOUR_QUESTION = [
  /\b(what (can|should|do) i do|how (can|do|should) i|any (tips|ideas|advice)|what to do)\b/i,
  /\b(kya karu|kya karun|kya karoon|kya karein|kya kare|kaise rokun|kaise rokein|kaise sambhalun)\b/i,
  /ఏం చేయాలి|ఏమి చేయాలి|ఎలా ఆపాలి|क्या करूं|क्या करूँ|क्या करें|कैसे रोकें/,
];

// Floating-panel questions about the visible week or a marked behaviour.
const WEEK_QUESTION = [/\bhow (was|were|is|are|did)\b.{0,40}\bweek\b/i, /\bkaise rah(e|a|i)\b|\bhafte\b.{0,30}\bkaise\b/i, /వారం.{0,30}ఎలా|ఎలా.{0,30}వారం/, /हफ़्ते.{0,30}कैसे/];
export const WHY_MARKED = [/\bwhy\b.{0,60}\b(marked|flagged|badge|worth discussing)\b/i, /marked kyun|nishaan kyun|निशान क्यों|ఎందుకు గుర్తించ/i];
export const ADD_TODAY = [/^\s*add something that happened/i, /aaj jo hua woh add/i, /आज जो हुआ वह जोड़/, /ఈ రోజు జరిగినది జోడించ/];
const SESSIONS_PAGE_WORDS = /closest|nearest|cheapest|\bfree\b|weekend|language|bhasha|sabse paas|muft|ఉచిత|దగ్గర|భాష|भाषा|पास|मुफ़्त/i;

const any = (res: RegExp[], text: string) => res.some((re) => re.test(text));

export function routeHints(text: string) {
  return {
    refuse: any(REFUSE, text),
    diagnosis: any(DIAGNOSIS, text),
    sessions: any(SESSIONS, text),
    tracksheet: any(TRACKSHEET, text),
    behaviourQuestion: any(BEHAVIOUR_QUESTION, text),
  };
}

const ORDER: Route[] = ["ACTIVITY", "BEHAVIOUR", "SESSIONS", "TRACKSHEET", "OTHER"];

export async function route(turn: Turn, deps: Deps): Promise<Route[]> {
  const text = turn.text;
  const h = routeHints(text);
  if (h.refuse) return ["REFUSE"];
  if (h.diagnosis) return ["DIAGNOSIS"];
  if (any(ADD_TODAY, text)) return ["OTHER"];
  if (any(WHY_MARKED, text) || (turn.pageContext?.page === "track" && any(WEEK_QUESTION, text) && !/\d/.test(text))) return ["TRACKSHEET"];

  // Answer to "which area?" from the previous turn.
  if (turn.state.pendingSessions && (resolveArea(text) || text.trim().split(/\s+/).length <= 4) && !h.tracksheet) {
    return ["SESSIONS"];
  }

  const set = new Set<Route>();
  try {
    const out = await deps.llm.json({
      task: "router",
      system: taskPrompt("router"),
      user: JSON.stringify({ MESSAGE: text }),
      schema: routerSchema,
      temperature: 0,
      maxTokens: 300,
    });
    for (const i of out.intents) if (i.confidence >= 0.5) set.add(i.intent);
  } catch (err) {
    if (!(err instanceof LlmError)) throw err;
    // Router outage: fall back to the hints alone.
    if (!h.sessions && !h.tracksheet && !h.behaviourQuestion) set.add(/\?\s*$/.test(text) ? "OTHER" : "ACTIVITY");
  }
  if (h.sessions) set.add("SESSIONS");
  if (h.tracksheet) set.add("TRACKSHEET");
  if (h.behaviourQuestion) set.add("BEHAVIOUR");
  // On the sessions page, "which one is closest?" / "anything free?" are about the visible search.
  if (turn.pageContext?.page === "sessions" && SESSIONS_PAGE_WORDS.test(text) && !set.has("ACTIVITY")) set.add("SESSIONS");

  // An advice question with nothing specific to log (no number, no day) is not an ACTIVITY.
  const specific = /\d/.test(text) || resolveDay(text, turn.now).kind !== "none";
  if (h.behaviourQuestion && !specific) set.delete("ACTIVITY");
  if (h.tracksheet && !specific) set.delete("ACTIVITY");
  if (h.sessions && set.has("ACTIVITY") && !specific && !/[.!]\s|\balso\b|\baur\b/i.test(text)) set.delete("ACTIVITY");
  if (set.size > 1) set.delete("OTHER");
  if (set.size === 0) set.add("OTHER");
  return ORDER.filter((r) => set.has(r));
}
