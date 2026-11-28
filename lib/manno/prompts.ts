// Prompts live in lib/manno/prompts/*.md (versioned in git, never inlined).
import { readFileSync } from "node:fs";
import { join } from "node:path";

export type PromptName =
  | "system"
  | "router"
  | "extract"
  | "redflag-classifier"
  | "feedback"
  | "feedback-guardrail"
  | "sessions-slots";

const cache = new Map<PromptName, string>();

export function loadPrompt(name: PromptName): string {
  let text = cache.get(name);
  if (!text) {
    text = readFileSync(join(process.cwd(), "lib", "manno", "prompts", `${name}.md`), "utf8");
    cache.set(name, text);
  }
  return text;
}

/** The shared system prompt plus a task prompt. */
export function taskPrompt(name: PromptName): string {
  return `${loadPrompt("system")}\n\n---\n\n${loadPrompt(name)}`;
}
