"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { tf, translator } from "@/lib/i18n";
import { LANGS, type Lang } from "@/lib/validation/auth";
import type { Card } from "@/lib/manno/schemas";
import type { DaySnapshot, WeekSnapshot } from "@/lib/chat/snapshot";
import { Button, Select } from "@/components/ui";
import { CardView, type CardActions } from "./Cards";
import { SidePanel } from "./SidePanel";

export interface ChatMessage {
  id: string;
  role: "parent" | "manno";
  text: string;
  cards: Card[];
  pending?: boolean;
  failed?: { text: string; clientMessageId: string };
}

interface Props {
  lang: Lang;
  child: { id: string; firstName: string; nickname: string | null };
  initialMessages: ChatMessage[];
  initialDay: DaySnapshot;
  initialWeek: WeekSnapshot;
}

/** Reads `event:`/`data:` blocks from a Server-Sent Events response body. */
async function readSse(res: Response, on: (event: string, data: unknown) => void) {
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

export function ChatView({ lang, child, initialMessages, initialDay, initialWeek }: Props) {
  const t = translator(lang);
  const router = useRouter();
  const name = child.nickname || child.firstName;
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [day, setDay] = useState(initialDay);
  const [week, setWeek] = useState(initialWeek);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  async function refreshPanel() {
    const [d, w] = await Promise.all([
      fetch(`/api/snapshot?childId=${child.id}&range=day`).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/snapshot?childId=${child.id}&range=week`).then((r) => (r.ok ? r.json() : null)),
    ]);
    if (d) setDay(d);
    if (w) setWeek(w);
  }

  const update = (id: string, fn: (m: ChatMessage) => ChatMessage) => setMessages((ms) => ms.map((m) => (m.id === id ? fn(m) : m)));
  const append = (m: ChatMessage) => setMessages((ms) => [...ms, m]);

  async function send(body: string, clientMessageId = crypto.randomUUID(), retryOf?: string) {
    if (!body.trim() || busy) return;
    setBusy(true);
    const replyId = `reply-${clientMessageId}`;
    if (retryOf) update(retryOf, (m) => ({ ...m, failed: undefined }));
    else append({ id: `me-${clientMessageId}`, role: "parent", text: body, cards: [] });
    append({ id: replyId, role: "manno", text: "", cards: [], pending: true });
    try {
      const res = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ clientMessageId, childId: child.id, text: body, lang }),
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
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const body = text;
    setText("");
    void send(body);
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSubmit(e);
    }
  }

  async function changeLang(next: Lang) {
    await fetch("/api/me", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ preferredLang: next }) });
    router.refresh();
  }

  // Follow-up replies from Save / Undo / clarify / track-it are added as new Manno messages.
  const actions: CardActions = {
    lang,
    addReply: (reply) => append({ id: `f-${crypto.randomUUID()}`, role: "manno", text: reply.text, cards: reply.cards }),
    replaceCard: (draftId, card) =>
      setMessages((ms) =>
        ms.map((m) => ({ ...m, cards: m.cards.map((c) => ("draftId" in c && c.draftId === draftId && c.type === card.type ? card : c)) })),
      ),
    refreshPanel: () => void refreshPanel(),
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <section className="flex min-h-[70vh] min-w-0 flex-col rounded-2xl border border-line bg-card">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <h1 className="text-xl font-extrabold">{t("chat.title")}</h1>
          <label className="flex items-center gap-2 text-sm font-semibold text-muted">
            <span>{t("chat.replyLang")}</span>
            <Select value={lang} onChange={(e) => void changeLang(e.target.value as Lang)} className="w-auto min-w-32" aria-label={t("chat.replyLang")}>
              {LANGS.map((l) => (
                <option key={l} value={l}>{t(`lang.${l}`)}</option>
              ))}
            </Select>
          </label>
        </header>

        <ol className="flex-1 space-y-4 overflow-y-auto px-4 py-5 md:px-6" aria-live="polite">
          <li className="max-w-[85%] rounded-2xl rounded-tl-sm bg-teal-soft px-4 py-3 text-ink">{tf(lang, "chat.welcome", { child: name })}</li>
          {messages.map((m) => (
            <li key={m.id} className={m.role === "parent" ? "flex flex-col items-end" : "flex flex-col items-start"}>
              {m.text || m.pending ? (
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 whitespace-pre-wrap ${
                    m.role === "parent" ? "rounded-tr-sm bg-teal text-white" : "rounded-tl-sm bg-paper text-ink"
                  }`}
                >
                  {m.text || <span className="text-muted">{t("chat.thinking")}</span>}
                </div>
              ) : null}
              {m.failed ? (
                <p className="mt-1 flex items-center gap-2 text-sm text-warm-ink">
                  {t("chat.error")}
                  <button type="button" className="min-h-11 font-bold underline" onClick={() => void send(m.failed!.text, m.failed!.clientMessageId, m.id)}>
                    {t("chat.retry")}
                  </button>
                </p>
              ) : null}
              {m.cards.length ? (
                <div className="mt-2 w-full max-w-xl space-y-2">
                  {m.cards.map((c, i) => (
                    <CardView key={`${m.id}-${i}`} card={c} actions={actions} />
                  ))}
                </div>
              ) : null}
            </li>
          ))}
          <div ref={endRef} />
        </ol>

        <form onSubmit={onSubmit} className="flex items-end gap-2 border-t border-line p-3">
          <label htmlFor="composer" className="sr-only">{tf(lang, "chat.placeholder", { child: name })}</label>
          <textarea
            id="composer"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKey}
            rows={2}
            maxLength={1000}
            placeholder={tf(lang, "chat.placeholder", { child: name })}
            className="min-h-11 flex-1 resize-none rounded-xl border border-line bg-white px-3.5 py-2.5 focus:border-teal focus:outline-none"
          />
          <Button type="submit" disabled={busy || !text.trim()}>{t("chat.send")}</Button>
        </form>
      </section>

      <SidePanel lang={lang} day={day} week={week} />
    </div>
  );
}
