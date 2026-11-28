"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { dateLocale, tf, translator, type MessageKey } from "@/lib/i18n";
import type { Lang } from "@/lib/validation/auth";
import type { Card, MannoReply } from "@/lib/manno/schemas";
import { formatDay, todayISO } from "@/lib/track/dates";
import { Button, DemoBadge, Input } from "@/components/ui";

export interface CardActions {
  lang: Lang;
  addReply: (reply: MannoReply) => void;
  replaceCard: (draftId: string, card: Card) => void;
  refreshPanel: () => void;
}

const box = "rounded-2xl border border-line bg-white p-4";
const DAY_KEYS: MessageKey[] = ["day.mon", "day.tue", "day.wed", "day.thu", "day.fri", "day.sat", "day.sun"];

async function post(url: string, body?: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { ok: res.ok, json };
}

export function CardView({ card, actions }: { card: Card; actions: CardActions }) {
  switch (card.type) {
    case "confirm":
      return <ConfirmCard card={card} actions={actions} />;
    case "clarify":
      return <ClarifyCard card={card} actions={actions} />;
    case "feedback":
      return <FeedbackCard card={card} lang={actions.lang} />;
    case "sessions":
      return <SessionsCard card={card} lang={actions.lang} />;
    case "urgent":
      return <UrgentCard card={card} lang={actions.lang} />;
    case "trackSuggest":
      return <TrackSuggestCard card={card} actions={actions} />;
    case "trackWeek":
      return <TrackWeekCard card={card} lang={actions.lang} />;
    case "links":
      return (
        <div className="flex flex-wrap gap-2">
          {card.links.map((l) => (
            <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center rounded-xl border border-teal bg-white px-4 font-bold text-teal hover:bg-teal-soft">
              {l.label}
            </Link>
          ))}
        </div>
      );
  }
}

function ConfirmCard({ card, actions }: { card: Extract<Card, { type: "confirm" }>; actions: CardActions }) {
  const t = translator(actions.lang);
  const [ticks, setTicks] = useState(card.behaviours.map((b) => b.addToTrack));
  const [editing, setEditing] = useState(false);
  const [date, setDate] = useState(card.dates[0] ?? todayISO());
  const [counts, setCounts] = useState(card.behaviours.map((b) => Number(/×(\d+)/.exec(b.label)?.[1] ?? 1)));
  const [busy, setBusy] = useState(false);
  const [undoLeft, setUndoLeft] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (undoLeft <= 0) return;
    const id = setTimeout(() => setUndoLeft((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [undoLeft]);

  async function save() {
    setBusy(true);
    setError(false);
    const { ok, json } = await post(`/api/chat/drafts/${card.draftId}/confirm`, {
      addToTrack: ticks,
      ...(editing || date !== card.dates[0] ? { date, counts } : {}),
    });
    setBusy(false);
    if (!ok) return setError(true);
    actions.replaceCard(card.draftId, json.card);
    actions.addReply(json.reply);
    actions.refreshPanel();
    setEditing(false);
    setUndoLeft(json.undoSeconds ?? 10);
  }

  async function undo() {
    setBusy(true);
    const { ok, json } = await post(`/api/chat/drafts/${card.draftId}/undo`);
    setBusy(false);
    setUndoLeft(0);
    if (!ok) return setError(true);
    actions.replaceCard(card.draftId, json.card);
    actions.addReply(json.reply);
    actions.refreshPanel();
  }

  const saved = card.status === "saved";
  return (
    <div className={`${box} ${saved ? "border-teal/50" : ""}`}>
      <dl className="space-y-1 text-sm">
        {card.rows.map((r, i) =>
          editing && i === 0 && card.dates.length ? (
            <div key={i} className="flex items-center gap-2">
              <dt className="w-20 shrink-0 font-bold text-muted">{t("chat.date")}</dt>
              <dd><Input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></dd>
            </div>
          ) : (
            <div key={i} className="flex gap-2">
              <dt className="w-20 shrink-0 font-bold text-muted">{r.label}</dt>
              <dd className="min-w-0">{r.value}</dd>
            </div>
          ),
        )}
      </dl>
      {card.behaviours.length ? (
        <ul className="mt-3 space-y-2 border-t border-line pt-3">
          {card.behaviours.map((b, i) => (
            <li key={b.index} className="text-sm">
              <p className="font-semibold">{b.label}</p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <label className="flex min-h-11 items-center gap-2">
                  <input type="checkbox" className="h-5 w-5 accent-teal" checked={ticks[i]} disabled={saved} onChange={(e) => setTicks((ts) => ts.map((x, j) => (j === i ? e.target.checked : x)))} />
                  {t("chat.addToTrack")}
                </label>
                {editing ? (
                  <label className="flex items-center gap-2">
                    {t("chat.count")}
                    <Input type="number" min={1} max={50} value={counts[i]} className="w-20" onChange={(e) => setCounts((cs) => cs.map((x, j) => (j === i ? Number(e.target.value) : x)))} />
                  </label>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {saved ? (
          <>
            <span className="font-bold text-teal">✓ {t("chat.savedState")}</span>
            {undoLeft > 0 ? (
              <Button variant="secondary" onClick={undo} disabled={busy}>{tf(actions.lang, "chat.undo", { n: undoLeft })}</Button>
            ) : null}
          </>
        ) : (
          <>
            <Button onClick={save} disabled={busy}>{busy ? t("common.saving") : t("chat.save")}</Button>
            <Button variant="secondary" onClick={() => setEditing((e) => !e)}>{editing ? t("chat.doneEditing") : t("chat.edit")}</Button>
          </>
        )}
      </div>
      {error ? <p className="mt-2 text-sm font-semibold text-warm-ink">{t("chat.error")}</p> : null}
    </div>
  );
}

function ClarifyCard({ card, actions }: { card: Extract<Card, { type: "clarify" }>; actions: CardActions }) {
  const t = translator(actions.lang);
  const [chosen, setChosen] = useState<string | null>(card.answer ?? null);
  const [busy, setBusy] = useState(false);
  async function pick(value: string) {
    setBusy(true);
    const { ok, json } = await post(`/api/chat/drafts/${card.draftId}/clarify`, { value });
    setBusy(false);
    if (!ok) return;
    setChosen(value);
    actions.addReply(json.reply);
  }
  return (
    <div className={box}>
      {/* The question itself is Manno's message just above; the card holds the answer chips. */}
      <p className="sr-only">{card.question}</p>
      <div className="flex flex-wrap gap-2">
        {card.chips.map((c) => (
          <button
            key={c.value}
            type="button"
            disabled={busy || chosen !== null}
            onClick={() => void pick(c.value)}
            aria-pressed={chosen === c.value}
            className={`min-h-11 rounded-full border px-4 text-sm font-bold disabled:cursor-default ${
              chosen === c.value ? "border-teal bg-teal text-white" : "border-line bg-white hover:border-teal disabled:opacity-60"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
      {chosen ? <p className="mt-2 text-xs text-muted">{t("chat.answered")}</p> : null}
    </div>
  );
}

function FeedbackCard({ card, lang }: { card: Extract<Card, { type: "feedback" }>; lang: Lang }) {
  const t = translator(lang);
  const [more, setMore] = useState(false);
  const tips = more ? [...card.tips, ...card.moreTips] : card.tips;
  return (
    <div className={box}>
      {tips.length ? (
        <ul className="space-y-2">
          {tips.map((tip) => (
            <li key={tip} className="flex gap-2"><span aria-hidden className="text-teal">•</span><span>{tip}</span></li>
          ))}
        </ul>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!more && card.moreTips.length ? <Button variant="secondary" onClick={() => setMore(true)}>{t("chat.moreTips")}</Button> : null}
        <Link href={card.sessionsHref} className="inline-flex min-h-11 items-center rounded-xl border border-teal px-4 font-bold text-teal hover:bg-teal-soft">
          {t("chat.findSession")}
        </Link>
        {card.demo ? <DemoBadge label={t("app.demoData")} /> : null}
      </div>
    </div>
  );
}

function SessionsCard({ card, lang }: { card: Extract<Card, { type: "sessions" }>; lang: Lang }) {
  const t = translator(lang);
  return (
    <div className={box}>
      {card.results.length ? (
        <ul className="space-y-3">
          {card.results.map((r) => (
            <li key={r.id} className="rounded-xl bg-paper p-3 text-sm">
              <p className="font-extrabold">{r.title}</p>
              <p className="text-muted">{r.centreName} · {r.area}{r.distanceKm !== null && r.mode === "in_person" ? ` · ${tf(lang, "sessions.km", { n: r.distanceKm })}` : ""}</p>
              <p>
                {r.days.map((d) => t(DAY_KEYS[["mon", "tue", "wed", "thu", "fri", "sat", "sun"].indexOf(d)] ?? "day.mon")).join(", ")} · {r.startTime}–{r.endTime} ·{" "}
                {tf(lang, "sessions.next", { date: formatDay(r.nextDate, dateLocale[lang], { weekday: "short", day: "numeric", month: "short" }) })}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <a href={`tel:${r.phone.replace(/[^0-9+]/g, "")}`} className="inline-flex min-h-11 items-center rounded-xl bg-teal px-3 font-bold text-white">
                  {t("chat.call")} {r.phone}
                </a>
                {r.isDemo ? <DemoBadge label={t("app.demoData")} /> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {card.alternatives.length ? (
        <div className="flex flex-wrap gap-2">
          {card.alternatives.map((a) => (
            <Link key={a.href} href={a.href} className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-4 text-sm font-bold hover:border-teal">{a.label}</Link>
          ))}
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted">{card.note}</span>
        {card.total ? (
          <Link href={card.seeAllHref} className="inline-flex min-h-11 items-center font-bold text-teal">{tf(lang, "chat.seeAll", { n: card.total })}</Link>
        ) : null}
      </div>
    </div>
  );
}

function UrgentCard({ card, lang }: { card: Extract<Card, { type: "urgent" }>; lang: Lang }) {
  const t = translator(lang);
  const [okay, setOkay] = useState(false);
  return (
    <div role="alert" className="rounded-2xl border border-warm-ink/40 bg-warm p-4 text-warm-ink">
      <p className="font-extrabold">{t("chat.urgentTitle")}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href="tel:112" className="inline-flex min-h-11 items-center rounded-xl bg-warm-ink px-4 font-bold text-white">{t("chat.call112")}</a>
        {card.centre ? (
          <a href={`tel:${card.centre.phone.replace(/[^0-9+]/g, "")}`} className="inline-flex min-h-11 items-center rounded-xl border border-warm-ink/40 bg-white px-4 font-bold">
            {t("chat.nearest")}: {card.centre.name} · {card.centre.phone}
          </a>
        ) : null}
        {card.centre?.isDemo ? <DemoBadge label={t("app.demoData")} /> : null}
      </div>
      {okay ? (
        <p className="mt-3 text-sm font-semibold">{t("chat.noted")}</p>
      ) : (
        <button type="button" onClick={() => setOkay(true)} className="mt-2 min-h-11 text-sm font-bold underline">{t("chat.okay")}</button>
      )}
    </div>
  );
}

function TrackSuggestCard({ card, actions }: { card: Extract<Card, { type: "trackSuggest" }>; actions: CardActions }) {
  const t = translator(actions.lang);
  const [state, setState] = useState<"open" | "done" | "dismissed">("open");
  async function accept() {
    const { ok } = await post("/api/chat/track-suggest", { childId: card.childId, name: card.name, area: card.area, direction: card.direction });
    if (ok) {
      setState("done");
      actions.refreshPanel();
    }
  }
  if (state === "dismissed") return null;
  return (
    <div className={box}>
      <p className="font-bold">{card.name}</p>
      {state === "done" ? (
        <p className="mt-2 font-semibold text-teal">✓ {t("chat.tracked")}</p>
      ) : (
        <div className="mt-2 flex gap-2">
          <Button onClick={accept}>{t("chat.trackIt")}</Button>
          <Button variant="secondary" onClick={() => setState("dismissed")}>{t("chat.notNow")}</Button>
        </div>
      )}
    </div>
  );
}

function TrackWeekCard({ card, lang }: { card: Extract<Card, { type: "trackWeek" }>; lang: Lang }) {
  const t = translator(lang);
  return (
    <div className={box}>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="text-muted">
              <th scope="col" className="py-1 text-left font-bold">{t("track.col.behaviour")}</th>
              {DAY_KEYS.map((k) => <th key={k} scope="col" className="px-1 py-1 text-center font-bold">{t(k)}</th>)}
              <th scope="col" className="py-1 text-right font-bold">{t("track.col.trend")}</th>
            </tr>
          </thead>
          <tbody>
            {card.rows.map((r) => (
              <tr key={r.name} className="border-t border-line/70">
                <th scope="row" className="py-1.5 pr-2 text-left font-semibold">
                  {r.name}{r.badge ? <span className="ml-1 rounded-full bg-warm px-1.5 text-xs text-warm-ink">!</span> : null}
                </th>
                {r.cells.map((c, i) => (
                  <td key={i} className="px-1 text-center"><span className={`inline-block min-w-6 rounded ${c ? "bg-teal/25 font-bold" : "text-muted/50"}`}>{c || "·"}</span></td>
                ))}
                <td className="text-right text-muted">{t(`track.trend.${r.trend}` as MessageKey)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Link href={card.href} className="mt-2 inline-flex min-h-11 items-center font-bold text-teal">{t("chat.openSheet")}</Link>
    </div>
  );
}
