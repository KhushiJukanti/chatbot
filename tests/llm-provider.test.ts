import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { GroqProvider, LlmError } from "@/lib/llm/provider";

const ok = (content: string) => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
const limited = (retryAfter: number) => new Response("{}", { status: 429, headers: { "retry-after": String(retryAfter) } });
const req = { task: "t", system: "s", user: "u", schema: z.object({ ok: z.boolean() }) };

afterEach(() => vi.unstubAllGlobals());

describe("GroqProvider rate limits", () => {
  it("retries a short per-minute limit, then succeeds", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(limited(1)).mockResolvedValueOnce(ok('{"ok":true}'));
    vi.stubGlobal("fetch", fetchMock);
    await expect(new GroqProvider("k", "m").json(req)).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fails fast when the API asks for a long wait (e.g. the daily quota is used up)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => limited(86)));
    const started = Date.now();
    await expect(new GroqProvider("k", "m").json(req)).rejects.toBeInstanceOf(LlmError);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it("retries invalid JSON once with the errors, then gives up", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => ok('{"ok":"yes"}'));
    vi.stubGlobal("fetch", fetchMock);
    await expect(new GroqProvider("k", "m").json(req)).rejects.toBeInstanceOf(LlmError);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
