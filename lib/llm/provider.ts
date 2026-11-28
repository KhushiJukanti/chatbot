// LLM access behind one small interface. The model only ever returns JSON that we validate with Zod;
// it never sees database ids or touches the database.
import type { ZodType, ZodTypeDef } from "zod";

export interface JsonRequest<T> {
  /** Short name for logs and the fake provider, e.g. "router". */
  task: string;
  system: string;
  user: string;
  schema: ZodType<T, ZodTypeDef, unknown>;
  temperature?: number;
  maxTokens?: number;
}

export interface LlmProvider {
  json<T>(req: JsonRequest<T>): Promise<T>;
}

export class LlmError extends Error {
  constructor(message: string, readonly task: string) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const MAX_SINGLE_WAIT_S = 20;
export const MAX_TOTAL_WAIT_S = 25;

/** Groq's OpenAI-compatible chat completions API in JSON mode. */
export class GroqProvider implements LlmProvider {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly baseUrl = "https://api.groq.com/openai/v1",
  ) {}

  private async call(task: string, system: string, user: string, temperature: number, maxTokens: number): Promise<string> {
    // Free-tier keys have small per-minute token budgets, so short waits are retried. A long wait (e.g. the
    // daily quota is used up) fails fast instead, so the parent gets a reply instead of a spinner.
    let waited = 0;
    for (let attempt = 0; attempt < 7; attempt++) {
      const res = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${this.apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          model: this.model,
          temperature,
          max_completion_tokens: maxTokens,
          response_format: { type: "json_object" },
          reasoning_effort: "low",
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        }),
        signal: AbortSignal.timeout(30_000),
      });
      if (res.status === 429 || res.status >= 500) {
        const retryAfter = Math.max(Number(res.headers.get("retry-after")) || 2 ** attempt, 1);
        if (retryAfter > MAX_SINGLE_WAIT_S || waited + retryAfter > MAX_TOTAL_WAIT_S) break;
        waited += retryAfter;
        await sleep(retryAfter * 1000);
        continue;
      }
      if (!res.ok) throw new LlmError(`LLM HTTP ${res.status}`, task);
      const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const content = body.choices?.[0]?.message?.content;
      if (!content) throw new LlmError("Empty LLM response", task);
      return content;
    }
    throw new LlmError("LLM rate-limited", task);
  }

  async json<T>(req: JsonRequest<T>): Promise<T> {
    const temperature = req.temperature ?? 0.1;
    const maxTokens = req.maxTokens ?? 1200;
    let user = req.user;
    // One retry with the validation errors, as the spec asks; then give up.
    for (let attempt = 0; attempt < 2; attempt++) {
      const raw = await this.call(req.task, req.system, user, temperature, maxTokens);
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        user = `${req.user}\n\nYour last answer was not valid JSON. Reply with JSON only.`;
        continue;
      }
      const result = req.schema.safeParse(parsed);
      if (result.success) return result.data;
      const issues = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
      user = `${req.user}\n\nYour last JSON did not match the schema (${issues}). Fix it and reply with JSON only.`;
    }
    throw new LlmError("LLM output failed validation twice", req.task);
  }
}

/** Scripted provider for tests: answers by task name, in order. */
export class FakeProvider implements LlmProvider {
  readonly calls: { task: string; user: string }[] = [];
  constructor(private readonly script: Record<string, unknown[] | ((user: string) => unknown)>) {}

  async json<T>(req: JsonRequest<T>): Promise<T> {
    this.calls.push({ task: req.task, user: req.user });
    const entry = this.script[req.task];
    const value = typeof entry === "function" ? entry(req.user) : entry?.shift();
    if (value === undefined) throw new LlmError(`No scripted answer for ${req.task}`, req.task);
    return req.schema.parse(value);
  }
}

let cached: LlmProvider | null = null;

export function getLlm(): LlmProvider {
  if (cached) return cached;
  const key = process.env.LLM_API_KEY;
  const provider = (process.env.LLM_PROVIDER || "groq").toLowerCase();
  if (!key) throw new LlmError("LLM_API_KEY is not set", "config");
  if (provider !== "groq") throw new LlmError(`Unsupported LLM_PROVIDER ${provider}`, "config");
  cached = new GroqProvider(key, process.env.LLM_MODEL || "openai/gpt-oss-120b");
  return cached;
}

export function setLlmForTests(p: LlmProvider | null) {
  cached = p;
}
