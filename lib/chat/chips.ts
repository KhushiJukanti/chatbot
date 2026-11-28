// Suggestion chips and context line for the floating Manno panel.
import { dateLocale, tf, type MessageKey } from "@/lib/i18n";
import type { Lang } from "@/lib/validation/auth";
import { addDays, formatDay } from "@/lib/track/dates";

export type PanelPage = "track" | "sessions";

export function chipsFor(page: PanelPage, lang: Lang, opts: { badged?: string | null } = {}): string[] {
  if (page === "track") {
    return [
      tf(lang, "panel.chip.tantrums", {}),
      opts.badged ? tf(lang, "panel.chip.whyMarked", { name: opts.badged }) : tf(lang, "panel.chip.showWeek", {}),
      tf(lang, "panel.chip.addToday", {}),
    ];
  }
  return (["panel.chip.speechLang", "panel.chip.freeWeekend", "panel.chip.closest"] as MessageKey[]).map((k) => tf(lang, k, {}));
}

export function contextLine(
  page: PanelPage,
  lang: Lang,
  opts: { childName: string; weekStart?: string; area?: string | null },
): string {
  if (page === "track") {
    const ws = opts.weekStart!;
    const range = `${formatDay(ws, dateLocale[lang])} – ${formatDay(addDays(ws, 6), dateLocale[lang])}`;
    return tf(lang, "panel.context.track", { child: opts.childName, range });
  }
  return opts.area ? tf(lang, "panel.context.sessions", { area: opts.area }) : tf(lang, "panel.context.sessionsNoArea", {});
}
