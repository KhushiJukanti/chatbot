// POST /api/chat/messages → Server-Sent Events: `status`, `delta` (reply text), `card`, `done` | `error`.
// The reply is built and checked by the guardrail first, then streamed, so nothing unchecked is shown.
import type { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, parseBody, unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";
import { ChildNotFound, handleChatMessage } from "@/lib/manno/pipeline";
import { langSchema } from "@/lib/validation/auth";
import { pageContextSchema } from "@/lib/validation/chat";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  clientMessageId: z.string().uuid(),
  childId: z.string().uuid(),
  text: z.string().trim().min(1).max(1000),
  lang: langSchema,
  pageContext: pageContextSchema.optional(),
});

const sse = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

export async function POST(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const parsed = await parseBody(req, bodySchema);
  if ("response" in parsed) return parsed.response;
  const body = parsed.data;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => controller.enqueue(encoder.encode(sse(event, data)));
      send("status", { state: "thinking" });
      try {
        const result = await handleChatMessage({
          parentId: parent.id,
          childId: body.childId,
          text: body.text,
          headerLang: body.lang,
          clientMessageId: body.clientMessageId,
          pageContext: body.pageContext ?? null,
        });
        // Stream the checked reply in small pieces.
        const pieces = result.reply.text.match(/\S+\s*/g) ?? [];
        for (let i = 0; i < pieces.length; i += 3) {
          send("delta", { text: pieces.slice(i, i + 3).join("") });
          await new Promise((r) => setTimeout(r, 25));
        }
        for (const card of result.reply.cards) send("card", card);
        send("done", {
          messageId: result.mannoMessageId,
          duplicate: result.duplicate,
          lang: result.reply.lang,
          flagged: Boolean(result.reply.flagged),
        });
      } catch (err) {
        if (err instanceof ChildNotFound) send("error", { code: "not_found", message: "Child not found" });
        else {
          console.error("chat failed:", err instanceof Error ? err.message : "unknown");
          send("error", { code: "server_error", message: "Something went wrong" });
        }
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}

export function GET() {
  return apiError(405, "invalid_input", "Use POST");
}
