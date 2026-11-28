// Builds confirm and clarify cards from a draft, in the parent's language.
import { DateTime } from "luxon";
import { dateLocale } from "@/lib/i18n";
import type { Lang } from "@/lib/validation/auth";
import { addDays, formatDay, todayISO } from "@/lib/track/dates";
import { ZONE } from "@/lib/time-resolver";
import type { Card, ConfirmRow, DraftPayload } from "./schemas";
import { tpl } from "./templates";

export function dayLabel(iso: string, lang: Lang, today = todayISO()): string {
  const date = formatDay(iso, dateLocale[lang], { weekday: "short", day: "numeric", month: "short" });
  if (iso === today) return `${tpl("today", lang)} (${date})`;
  if (iso === addDays(today, -1)) return `${tpl("yesterday", lang)} (${date})`;
  return date;
}

const hm = (iso: string) => DateTime.fromISO(iso).setZone(ZONE).toFormat("HH:mm");

export function confirmRows(p: DraftPayload, lang: Lang): ConfirmRow[] {
  const rows: ConfirmRow[] = [];
  const dates = [...new Set([...p.events.map((e) => e.date), ...p.behaviours.map((b) => b.date)].filter(Boolean))] as string[];
  if (dates.length) rows.push({ label: tpl("rowDate", lang), value: dates.map((d) => dayLabel(d, lang)).join(", ") });

  for (const e of p.events) {
    const before = rows.length;
    if (e.sleepStart || e.sleepEnd) {
      const start = e.sleepStart ? hm(e.sleepStart) : "?";
      const end = e.sleepEnd ? hm(e.sleepEnd) : "?";
      const span =
        e.sleepStart && e.sleepEnd
          ? ` (${formatDay(e.sleepStart.slice(0, 10), dateLocale[lang])} → ${formatDay(e.sleepEnd.slice(0, 10), dateLocale[lang])})`
          : "";
      rows.push({ label: tpl("rowSleep", lang), value: `${start} → ${end}${span}${e.sleepText ? ` · ${e.sleepText}` : ""}` });
    } else if (e.sleepText) {
      rows.push({ label: tpl("rowSleep", lang), value: e.sleepText });
    }
    if (e.meals !== null || e.mealText) {
      rows.push({
        label: tpl("rowMeals", lang),
        value: [e.meals !== null ? tpl("mealsCount", lang, { n: e.meals }) : null, e.mealText].filter(Boolean).join(" · "),
      });
    }
    if (e.mood) rows.push({ label: tpl("rowMood", lang), value: e.mood });
    if (e.activities.length) rows.push({ label: tpl("rowPlay", lang), value: e.activities.join(", ") });
    if (rows.length === before) rows.push({ label: tpl("rowNote", lang), value: e.caption });
  }
  return rows;
}

export function behaviourLabel(b: DraftPayload["behaviours"][number]): string {
  return [
    b.isNewSkill ? `⭐ ${b.behaviour}` : b.behaviour,
    b.count > 1 ? `×${b.count}` : null,
    b.timeOfDay,
    b.intensity,
    b.durationMin ? `${b.durationMin} min` : null,
    b.before ? `before: ${b.before}` : null,
    b.after ? `after: ${b.after}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function confirmCard(draftId: string, p: DraftPayload, status: "confirming" | "saved" | "undone" = "confirming"): Card {
  return {
    type: "confirm",
    draftId,
    rows: confirmRows(p, p.lang),
    behaviours: p.behaviours.map((b, index) => ({ index, label: behaviourLabel(b), addToTrack: b.addToTrack })),
    dates: [...new Set([...p.events.map((e) => e.date), ...p.behaviours.map((b) => b.date)].filter(Boolean))] as string[],
    status,
  };
}

export function clarifyCard(draftId: string, p: DraftPayload): Card | null {
  const q = p.questions[0];
  if (!q) return null;
  if (q.field === "date") {
    return {
      type: "clarify",
      draftId,
      question: tpl("askDate", p.lang),
      chips: q.options.map((d) => ({ label: dayLabel(d, p.lang), value: d })),
    };
  }
  return {
    type: "clarify",
    draftId,
    question: tpl("askCount", p.lang),
    chips: q.options.map((n) => ({ label: String(n), value: String(n) })),
  };
}
