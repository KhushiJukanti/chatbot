// Safety screen: runs on every chat message before anything else.
// 1) keyword lists for all four languages (deterministic, always on);
// 2) an LLM classifier with a low threshold for anything the lists miss.
import { z } from "zod";
import type { LlmProvider } from "@/lib/llm/provider";
import { loadPrompt } from "@/lib/manno/prompts";
import en from "./keywords/en.json";
import hi from "./keywords/hi.json";
import hinglish from "./keywords/hinglish.json";
import te from "./keywords/te.json";

export const CATEGORIES = [
  "lost_skills", "self_injury", "seizure", "not_eating_drinking", "injury", "safeguarding", "parent_distress",
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface ScreenResult {
  flagged: boolean;
  category: Category | null;
  source: "keyword" | "classifier" | null;
  matched?: string;
}

type KeywordFile = Record<Category, string[]> & { _meta?: string };
const LISTS: KeywordFile[] = [en, hi, hinglish, te] as KeywordFile[];

const norm = (s: string) => s.toLowerCase().normalize("NFC").replace(/[’']/g, "'").replace(/\s+/g, " ");
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Latin phrases match on word boundaries ("fits" must not match "benefits"); other scripts as substrings. */
function matches(text: string, phrase: string): boolean {
  const p = norm(phrase);
  if (/^[\x20-\x7e]+$/.test(p)) return new RegExp(`(^|[^a-z])${escape(p)}($|[^a-z])`).test(text);
  return text.includes(p);
}

export function keywordScreen(text: string): ScreenResult {
  const t = norm(text);
  for (const category of CATEGORIES) {
    for (const list of LISTS) {
      const hit = list[category]?.find((p) => matches(t, p));
      if (hit) return { flagged: true, category, source: "keyword", matched: hit };
    }
  }
  return { flagged: false, category: null, source: null };
}

const classifierSchema = z.object({
  flag: z.boolean(),
  category: z.enum([...CATEGORIES, "none"]).catch("none"),
  confidence: z.number().min(0).max(1),
});

export const minClassifierConfidence = () => Number(process.env.REDFLAG_MIN_CONFIDENCE || 0.4);

export async function screen(text: string, llm: LlmProvider | null): Promise<ScreenResult> {
  const kw = keywordScreen(text);
  if (kw.flagged || !llm) return kw;
  try {
    const out = await llm.json({
      task: "redflag",
      system: loadPrompt("redflag-classifier"),
      user: JSON.stringify({ message: text }),
      schema: classifierSchema,
      temperature: 0,
      maxTokens: 300,
    });
    if (out.flag && out.category !== "none" && out.confidence >= minClassifierConfidence()) {
      return { flagged: true, category: out.category, source: "classifier" };
    }
  } catch (err) {
    // The keyword screen already ran; a classifier outage must not block every message.
    console.error("red-flag classifier failed:", err instanceof Error ? err.message : "unknown error");
  }
  return kw;
}
