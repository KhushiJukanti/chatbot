// Deterministic day and sleep-time resolution in Asia/Kolkata. Rule 4: anything ambiguous is returned
// as "ambiguous" with candidate dates so Manno can ask ONE question; nothing is guessed.
import { DateTime } from "luxon";

export const ZONE = "Asia/Kolkata";

export type DayResolution =
  | { kind: "date"; date: string; marker: string }
  | { kind: "ambiguous"; options: string[]; reason: "kal" | "parso" | "weekday" }
  | { kind: "future"; marker: string }
  | { kind: "none" };

const norm = (s: string) => ` ${s.toLowerCase().normalize("NFC").replace(/[.,!?;:"“”'’()]/g, " ").replace(/\s+/g, " ")} `;
const has = (t: string, words: string[]) => words.find((w) => (/^[a-z ]+$/.test(w) ? t.includes(` ${w} `) : t.includes(w))) ?? null;

// Hinglish / Hindi past and future verb forms that disambiguate "kal" and "parso". TODO: review.
const PAST_VERBS = [
  "kiya", "kiye", "ki thi", "gaya", "gayi", "gaye", "soya", "soyi", "soye", "utha", "uthi", "khaya", "khayi", "khaye",
  "roya", "royi", "tha", "thi", "hua", "hui", "hue", "liya", "li", "diya", "di", "khela", "kheli", "khele",
  "padha", "aaya", "aayi", "bola", "boli", "pi", "piya", "nahaya", "naha", "gira", "giri", "maara", "mara", "chala",
  "किया", "गया", "गई", "सोया", "सोई", "उठा", "उठी", "खाया", "खाई", "रोया", "रोई", "था", "थी", "हुआ", "हुई", "खेला", "खेली", "बोला", "बोली",
];
const FUTURE_SUFFIX = /\b\w+(ega|egi|enge|oge|unga|ungi)\b|ेगा|ेगी|ेंगे/;

const WEEKDAY_WORDS: string[][] = [
  ["monday", "somvar", "somwar", "सोमवार", "సోమవారం"],
  ["tuesday", "mangalvar", "mangalwar", "मंगलवार", "మంగళవారం"],
  ["wednesday", "budhvar", "budhwar", "बुधवार", "బుధవారం"],
  ["thursday", "guruvar", "guruwar", "गुरुवार", "గురువారం"],
  ["friday", "shukravar", "shukrawar", "शुक्रवार", "శుక్రవారం"],
  ["saturday", "shanivar", "shaniwar", "शनिवार", "శనివారం"],
  ["sunday", "ravivar", "raviwar", "itvar", "रविवार", "ఆదివారం"],
];
const LAST_WORDS = ["last", "pichhle", "pichle", "पिछले", "గత", "పోయిన"];

export function resolveDay(text: string, now: DateTime): DayResolution {
  const t = norm(text);
  const today = now.setZone(ZONE).startOf("day");
  const iso = (d: DateTime) => d.toISODate()!;
  const minus = (n: number) => iso(today.minus({ days: n }));

  // Most specific first.
  let m = has(t, ["day before yesterday", "మొన్న"]);
  if (m) return { kind: "date", date: minus(2), marker: m };
  m = has(t, ["yesterday", "last night", "నిన్న", "నిన్న రాత్రి"]);
  if (m) return { kind: "date", date: minus(1), marker: m };
  m = has(t, ["tomorrow", "రేపు"]);
  if (m) return { kind: "future", marker: m };
  m = has(t, ["today", "this morning", "this afternoon", "this evening", "tonight", "aaj", "आज", "ఇవాళ", "ఈ రోజు", "ఈరోజు", "నేడు"]);
  if (m) return { kind: "date", date: minus(0), marker: m };

  const pastVerb = PAST_VERBS.some((v) => has(t, [v]));
  const futureVerb = FUTURE_SUFFIX.test(t);
  m = has(t, ["parso", "parson", "परसों"]);
  if (m) {
    if (pastVerb && !futureVerb) return { kind: "date", date: minus(2), marker: m };
    if (futureVerb && !pastVerb) return { kind: "future", marker: m };
    return { kind: "ambiguous", options: [minus(2), minus(0)], reason: "parso" };
  }
  m = has(t, ["kal", "kl", "कल"]);
  if (m) {
    if (pastVerb && !futureVerb) return { kind: "date", date: minus(1), marker: m };
    if (futureVerb && !pastVerb) return { kind: "future", marker: m };
    return { kind: "ambiguous", options: [minus(1), minus(0)], reason: "kal" };
  }

  for (let i = 0; i < 7; i++) {
    const w = has(t, WEEKDAY_WORDS[i]!);
    if (!w) continue;
    // Most recent occurrence on or before today (Luxon weekday: Mon=1).
    const back = (today.weekday - (i + 1) + 7) % 7;
    const recent = today.minus({ days: back });
    const isLast = LAST_WORDS.some((l) => t.includes(`${l} ${w}`) || t.includes(`${l}${w}`));
    if (isLast) return { kind: "date", date: iso(back === 0 ? recent.minus({ days: 7 }) : recent), marker: w };
    return { kind: "ambiguous", options: [iso(recent), iso(recent.minus({ days: 7 }))], reason: "weekday" };
  }
  return { kind: "none" };
}

const MORNING_WORDS = ["morning", "subah", "सुबह", "ఉదయం"];
const EVENING_WORDS = ["night", "raat", "रात", "రాత్రి", "shaam", "शाम", "సాయంత్రం", "evening"];

export interface SleepInput {
  start?: string | null; // "HH:mm" as the model read it
  end?: string | null;
  text: string; // the parent's original words
}

export interface SleepResolution {
  start: DateTime | null;
  end: DateTime | null;
  startDate: string | null;
  endDate: string | null;
}

const parseHm = (s: string | null | undefined) => {
  const m = s?.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h <= 23 && min <= 59 ? { h, min } : null;
};

/**
 * Turns "slept at 10, woke at 6" into concrete times. Overnight sleep starts on day D and ends on D+1.
 * A bedtime between 6 and 11 with no morning word is read as evening (children rarely go to bed at 9 a.m.).
 */
export function resolveSleep(input: SleepInput, day: DayResolution, now: DateTime): SleepResolution {
  const t = norm(input.text);
  const local = now.setZone(ZONE);
  const today = local.startOf("day");
  let s = parseHm(input.start);
  const e = parseHm(input.end);
  if (!s && !e) return { start: null, end: null, startDate: null, endDate: null };

  const raw = input.text.toLowerCase();
  const morningSaid = MORNING_WORDS.some((w) => has(t, [w])) || /\d\s?(am|a\.m\.)/.test(raw);
  const eveningSaid = EVENING_WORDS.some((w) => has(t, [w])) || /\d\s?(pm|p\.m\.)/.test(raw);
  if (s && s.h >= 6 && s.h <= 11 && (eveningSaid || !morningSaid)) {
    s = { h: s.h + 12, min: s.min };
  }
  const minutes = (x: { h: number; min: number }) => x.h * 60 + x.min;
  const overnight = Boolean(s && e && minutes(e) < minutes(s));

  let startDay: DateTime;
  if (day.kind === "date") {
    startDay = DateTime.fromISO(day.date, { zone: ZONE });
  } else if (s && e && overnight) {
    // Ends this morning if that time has passed, otherwise it was the night before.
    const endDay = minutes(e) <= local.hour * 60 + local.minute ? today : today.minus({ days: 1 });
    startDay = endDay.minus({ days: 1 });
  } else if (s) {
    startDay = minutes(s) <= local.hour * 60 + local.minute ? today : today.minus({ days: 1 });
  } else {
    startDay = today;
  }

  const start = s ? startDay.set({ hour: s.h, minute: s.min }) : null;
  const end = e ? (overnight ? startDay.plus({ days: 1 }) : startDay).set({ hour: e.h, minute: e.min }) : null;
  return { start, end, startDate: start?.toISODate() ?? null, endDate: end?.toISODate() ?? null };
}
