"use client";

// Shared chat state for the full chat page and the floating panel: same API, same streaming, same cards.
import { useCallback, useRef, useState } from "react";
import type { Lang } from "@/lib/validation/auth";
import type { Card } from "@/lib/manno/schemas";
import type { PageContext } from "@/lib/validation/chat";
import type { CardActions } from "./Cards";

export interface ChatMessage {
  id: string;
  role: "parent" | "manno";
  text: string;
  cards: Card[];
  pending?: boolean;
  failed?: { text: string; clientMessageId: string };
}

/** Reads `event:`/`data:` blocks from a Server-Sent Events response body. */
export async function readSse(res: Response, on: (event: string, data: unknown) => void) {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buffer.indexOf("\n\n")) >= 0) {
      const block = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const event = /^event: (.*)$/m.exec(block)?.[1] ?? "message";
      const data = /^data: (.*)$/m.exec(block)?.[1];
      if (data) on(event, JSON.parse(data));
    }
  }
}

export function useChat(opts: {
  lang: Lang;
  childId: string;
  initialMessages: ChatMessage[];
  /** What the parent is looking at (floating panel only). */
  pageContext?: () => PageContext | undefined;
  /** Called after anything is saved, undone or added to the sheet. */
  onDataChanged?: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>(opts.initialMessages);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const update = (id: string, fn: (m: ChatMessage) => ChatMessage) => setMessages((ms) => ms.map((m) => (m.id === id ? fn(m) : m)));
  const append = (m: ChatMessage) => setMessages((ms) => [...ms, m]);

  const send = useCallback(async (body: string, clientMessageId: string = crypto.randomUUID(), retryOf?: string) => {
    if (!body.trim() || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    const { lang, childId, pageContext } = optsRef.current;
    const replyId = `reply-${clientMessageId}`;
    if (retryOf) update(retryOf, (m) => ({ ...m, failed: undefined }));
    else append({ id: `me-${clientMessageId}`, role: "parent", text: body, cards: [] });
    append({ id: replyId, role: "manno", text: "", cards: [], pending: true });
    try {
      const context = pageContext?.();
      const res = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ clientMessageId, childId, text: body, lang, ...(context ? { pageContext: context } : {}) }),
      });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      let failed = false;
      await readSse(res, (event, data) => {
        if (event === "delta") update(replyId, (m) => ({ ...m, text: m.text + (data as { text: string }).text }));
        else if (event === "card") update(replyId, (m) => ({ ...m, cards: [...m.cards, data as Card] }));
        else if (event === "done") update(replyId, (m) => ({ ...m, pending: false }));
        else if (event === "error") failed = true;
      });
      if (failed) throw new Error("stream error");
    } catch {
      // Same clientMessageId on retry, so the server never stores it twice.
      setMessages((ms) => ms.filter((m) => m.id !== replyId));
      update(retryOf ?? `me-${clientMessageId}`, (m) => ({ ...m, failed: { text: body, clientMessageId } }));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  // Follow-up replies from Save / Undo / clarify / track-it are added as new Manno messages.
  const actions: CardActions = {
    lang: opts.lang,
    addReply: (reply) => append({ id: `f-${crypto.randomUUID()}`, role: "manno", text: reply.text, cards: reply.cards }),
    replaceCard: (draftId, card) =>
      setMessages((ms) =>
        ms.map((m) => ({ ...m, cards: m.cards.map((c) => ("draftId" in c && c.draftId === draftId && c.type === card.type ? card : c)) })),
      ),
    refreshPanel: () => optsRef.current.onDataChanged?.(),
  };

  return { messages, setMessages, busy, send, actions };
}
