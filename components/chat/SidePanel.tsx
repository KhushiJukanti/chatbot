"use client";

import Link from "next/link";
import { DateTime } from "luxon";
import { tf, translator, type MessageKey } from "@/lib/i18n";
import type { Lang } from "@/lib/validation/auth";
import type { DaySnapshot, WeekSnapshot } from "@/lib/chat/snapshot";

const hm = (iso: string | null) => (iso ? DateTime.fromISO(iso).setZone("Asia/Kolkata").toFormat("HH:mm") : "?");

export function SidePanel({ lang, day, week }: { lang: Lang; day: DaySnapshot; week: WeekSnapshot }) {
  const t = translator(lang);
  const none = <span className="text-muted">{t("chat.notLogged")}</span>;
  return (
    <aside className="space-y-4">
      <section className="rounded-2xl border border-line bg-card p-4">
        <h2 className="mb-3 font-extrabold">{t("chat.today")}</h2>
        <dl className="space-y-2 text-sm">
          <div><dt className="font-bold text-muted">{t("chat.sleep")}</dt><dd>{day.sleep ? `${hm(day.sleep.start)} → ${hm(day.sleep.end)}` : none}</dd></div>
          <div><dt className="font-bold text-muted">{t("chat.meals")}</dt><dd>{day.meals !== null ? day.meals : none}</dd></div>
          <div><dt className="font-bold text-muted">{t("chat.mood")}</dt><dd>{day.mood ?? none}</dd></div>
          <div><dt className="font-bold text-muted">{t("chat.did")}</dt><dd>{day.activities.length ? day.activities.join(", ") : none}</dd></div>
          {day.practiceGoals.length ? (
            <div>
              <dt className="font-bold text-muted">{t("chat.practice")}</dt>
              <dd><ul className="list-inside list-disc">{day.practiceGoals.map((g) => <li key={g}>{g}</li>)}</ul></dd>
            </div>
          ) : null}
        </dl>
      </section>

      <section className="rounded-2xl border border-line bg-card p-4">
        <h2 className="mb-3 font-extrabold">{t("chat.thisWeek")}</h2>
        {week.rows.length ? (
          <ul className="space-y-1.5 text-sm">
            {week.rows.map((r) => (
              <li key={r.name} className="flex justify-between gap-2">
                <span className="font-semibold">{r.name}</span>
                <span className="text-muted whitespace-nowrap">{r.total} · {t(`track.trend.${r.trend}` as MessageKey)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">{t("track.empty")}</p>
        )}
        <Link href="/track" className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-teal">{t("chat.openSheet")}</Link>
      </section>

      {week.badges.map((b) => (
        <section key={b} className="rounded-2xl bg-warm p-4 text-sm text-warm-ink">
          <p className="font-semibold">{tf(lang, "track.badge.text", { name: b })}</p>
          <Link href="/sessions?type=behaviour" className="mt-2 inline-flex min-h-11 items-center font-bold underline">{t("track.badge.link")}</Link>
        </section>
      ))}
    </aside>
  );
}
