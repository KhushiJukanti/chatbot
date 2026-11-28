// Checks any model-written text before a parent sees it (Rules 1, 2 and 9).
import type { Lang } from "@/lib/validation/auth";
import type { LlmProvider } from "@/lib/llm/provider";
import { findBannedWord } from "@/lib/safety/banned-words";
import { isInScript } from "./lang";
import { loadPrompt } from "./prompts";
import { guardrailSchema } from "./schemas";

// Labels and deficit words Manno must not use (system prompt "NEVER" list). TODO: review.
const DEFICIT: Record<Lang, RegExp> = {
  en: /\b(normal|abnormal|fix|fixed|behind|problems?|delay(ed)?|disorders?|symptoms?|autis\w*|adhd|asd|diagnos\w*|syndrome|disabilit\w*|condition)\b/i,
  hinglish: /\b(normal|abnormal|problem|problems|fix|theek karna|bimari|delay|disorder|autism|adhd)\b/i,
  hi: /समस्या|देरी|असामान्य|सामान्य|विकार|लक्षण|बीमारी|ऑटिज़्म|ऑटिज्म|नॉर्मल/,
  te: /సమస్య|ఆలస్యం|అసాధారణ|సాధారణ|రుగ్మత|లక్షణ|జబ్బు|ఆటిజం|నార్మల్/,
};

export interface GuardResult {
  ok: boolean;
  reason?: string;
}

/** Deterministic part: banned/deficit words, reply script and length. */
export function regexGuard(text: string, lang: Lang): GuardResult {
  const banned = findBannedWord(text);
  if (banned) return { ok: false, reason: `banned word ${banned}` };
  for (const re of Object.values(DEFICIT)) if (re.test(text)) return { ok: false, reason: `deficit word ${re}` };
  if (!isInScript(text, lang)) return { ok: false, reason: `not in ${lang} script` };
  const sentences = text.split(/(?<=[.!?।])\s+/).filter(Boolean).length;
  if (sentences > 4) return { ok: false, reason: "too long" };
  return { ok: true };
}

export async function guard(text: string, lang: Lang, llm: LlmProvider): Promise<GuardResult> {
  const r = regexGuard(text, lang);
  if (!r.ok) return r;
  try {
    const out = await llm.json({
      task: "guardrail",
      system: loadPrompt("feedback-guardrail"),
      user: JSON.stringify({ reply: text }),
      schema: guardrailSchema,
      temperature: 0,
      maxTokens: 200,
    });
    return out.pass ? { ok: true } : { ok: false, reason: out.reason };
  } catch {
    // If the checker is down, only the deterministic check has passed: treat as a fail and use the template.
    return { ok: false, reason: "guardrail unavailable" };
  }
}
