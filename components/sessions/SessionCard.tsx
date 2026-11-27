// One CDC session. Renders only fields from the directory row; nothing is made up.
import { tf, translator, type MessageKey } from "@/lib/i18n";
import type { Lang } from "@/lib/validation/auth";
import type { SessionResult } from "@/lib/cdc/search";
import { formatDay } from "@/lib/track/dates";
import { DemoBadge } from "@/components/ui";
import { SaveButton } from "./SaveButton";

const DAY_KEY: Record<string, MessageKey> = {
  mon: "day.mon", tue: "day.tue", wed: "day.wed", thu: "day.thu", fri: "day.fri", sat: "day.sat", sun: "day.sun",
};

export function formatAge(months: number, lang: Lang): string {
  if (months < 24) return tf(lang, "sessions.months", { n: months });
  const years = Math.floor(months / 12);
  const half = months % 12 >= 6 ? "½" : "";
  return tf(lang, "sessions.years", { n: `${years}${half}` });
}

export function languageName(code: string, lang: Lang): string {
  const t = translator(lang);
  return code === "en" || code === "hi" || code === "te" ? t(`lang.${code}`) : code.toUpperCase();
}

export function telHref(phone: string) {
  return `tel:${phone.replace(/[^0-9+]/g, "")}`;
}

export function directionsHref(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function SessionCard({ result: r, lang, locale, saved }: { result: SessionResult; lang: Lang; locale: string; saved: boolean }) {
  const t = translator(lang);
  return (
    <article className="flex h-full flex-col rounded-2xl border border-line bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-teal">{t(`sessions.type.${r.type}` as MessageKey)}</p>
          <h2 className="text-lg leading-snug font-extrabold">{r.title}</h2>
          <p className="text-sm font-semibold text-muted">
            {r.centre.name} · {r.centre.area}
          </p>
        </div>
        {r.centre.isDemo ? <DemoBadge label={t("app.demoData")} /> : null}
      </div>

      <dl className="mt-3 grid grid-cols-1 gap-1 text-sm">
        <div>
          <dt className="sr-only">{t("sessions.filter.when")}</dt>
          <dd className="font-bold">
            {r.days.map((d) => t(DAY_KEY[d]!)).join(", ")} · {r.startTime}–{r.endTime}
          </dd>
          <dd className="text-muted">
            {tf(lang, "sessions.next", { date: formatDay(r.nextDate, locale, { weekday: "short", day: "numeric", month: "short" }) })}
          </dd>
        </div>
        <dd>
          {tf(lang, "sessions.ages", { range: `${formatAge(r.ageMinMonths, lang)} – ${formatAge(r.ageMaxMonths, lang)}` })}
          {" · "}
          {r.languages.map((l) => languageName(l, lang)).join(", ")}
        </dd>
        <dd>
          {t(`sessions.mode.${r.mode}` as MessageKey)}
          {r.distanceKm !== null && r.mode === "in_person" ? ` · ${tf(lang, "sessions.km", { n: r.distanceKm })}` : null}
          {r.feeText ? ` · ${r.feeText}` : null}
          {r.seats ? ` · ${tf(lang, "sessions.seats", { n: r.seats })}` : null}
        </dd>
      </dl>

      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        <a href={telHref(r.centre.phone)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal px-4 font-bold text-white hover:bg-teal-dark">
          {t("sessions.call")} <span className="font-semibold opacity-90">{r.centre.phone}</span>
        </a>
        {r.mode === "in_person" ? (
          <a
            href={directionsHref(r.centre.lat, r.centre.lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 font-bold hover:border-teal hover:text-teal"
          >
            {t("sessions.directions")}
          </a>
        ) : null}
        <SaveButton sessionId={r.id} initialSaved={saved} labels={{ save: t("sessions.save"), saved: t("sessions.savedLabel") }} />
      </div>
    </article>
  );
}
