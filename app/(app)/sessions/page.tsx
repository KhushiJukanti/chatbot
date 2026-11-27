import Link from "next/link";
import { redirect } from "next/navigation";
import { currentParent } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dateLocale, tf, translator, type MessageKey } from "@/lib/i18n";
import { searchSessions, whenRange, type When } from "@/lib/cdc/search";
import { todayISO } from "@/lib/track/dates";
import { MAX_RADIUS_KM, SESSION_MODES, sessionSearchSchema, WHEN } from "@/lib/validation/cdc";
import { DemoBadge, PageHeader } from "@/components/ui";
import { SearchBar } from "@/components/sessions/SearchBar";
import { SessionCard } from "@/components/sessions/SessionCard";

type Params = Record<string, string | undefined>;

const TYPE_CHIPS = ["behaviour", "speech", "occupational", "parent_training", "assessment"] as const;
const LANG_CHIPS = ["en", "hi", "te"] as const;

export default async function SessionsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const parent = await currentParent();
  if (!parent) redirect("/login");
  const t = translator(parent.preferredLang);
  const lang = parent.preferredLang;
  const sp = await searchParams;

  // Location: URL first, then the parent's saved location, then their saved area.
  const hasUrlPlace = Boolean(sp.area || (sp.lat && sp.lng));
  const lat = sp.lat ?? (!hasUrlPlace && parent.lat !== null ? String(parent.lat) : undefined);
  const lng = sp.lng ?? (!hasUrlPlace && parent.lng !== null ? String(parent.lng) : undefined);
  const area = sp.area ?? (!hasUrlPlace && lat === undefined ? (parent.area ?? undefined) : undefined);
  const when: When = (WHEN as readonly string[]).includes(sp.when ?? "") ? (sp.when as When) : "any";
  const range = whenRange(when, todayISO());

  const parsed = sessionSearchSchema.safeParse({
    lat, lng, area,
    type: sp.type || undefined,
    language: sp.lang || undefined,
    mode: sp.mode || undefined,
    radiusKm: sp.radius || undefined,
    from: range.from,
    to: range.to,
    days: range.days,
  });
  const showingSaved = sp.view === "saved";
  const anyRange = whenRange("any", todayISO());
  // The saved list ignores the filters: it shows every saved session that still meets in the next 4 weeks.
  const input = showingSaved
    ? sessionSearchSchema.parse({ lat, lng, area, radiusKm: MAX_RADIUS_KM, from: anyRange.from, to: anyRange.to })
    : parsed.success
      ? parsed.data
      : sessionSearchSchema.parse({ from: range.from, to: range.to });

  const [outcome, savedRows, demoCount] = await Promise.all([
    searchSessions(input),
    prisma.savedSession.findMany({ where: { parentId: parent.id }, select: { sessionId: true } }),
    prisma.cdcCentre.count({ where: { verified: true, isDemo: true } }),
  ]);
  const saved = new Set(savedRows.map((s) => s.sessionId));
  const results = showingSaved ? outcome.results.filter((r) => saved.has(r.id)) : outcome.results;

  // Builds a /sessions URL keeping current filters, with overrides (undefined removes a key).
  const href = (over: Params) => {
    const next: Params = { area: sp.area, lat: sp.lat, lng: sp.lng, type: sp.type, lang: sp.lang, when: sp.when, mode: sp.mode, radius: sp.radius, ...over };
    const qs = new URLSearchParams(Object.entries(next).filter((e): e is [string, string] => Boolean(e[1])));
    return `/sessions${qs.size ? `?${qs}` : ""}`;
  };

  const chip = (label: string, to: string, active: boolean) => (
    <Link
      key={label}
      href={to}
      aria-current={active ? "true" : undefined}
      className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold whitespace-nowrap transition-colors ${
        active ? "border-teal bg-teal text-white" : "border-line bg-white text-ink hover:border-teal hover:text-teal"
      }`}
    >
      {label}
    </Link>
  );

  const placeLine = outcome.origin
    ? outcome.origin.source === "location"
      ? t("sessions.nearYou")
      : tf(lang, "sessions.nearArea", { place: outcome.origin.label })
    : null;
  const anyDemo = results.some((r) => r.centre.isDemo) || (results.length === 0 && demoCount > 0);

  return (
    <>
      <PageHeader title={t("sessions.title")} subtitle={t("sessions.subtitle")} />

      <SearchBar
        lang={lang}
        initialArea={sp.area ?? (sp.lat ? "" : (parent.area ?? ""))}
        keep={{ type: sp.type, lang: sp.lang, when: sp.when, mode: sp.mode, radius: sp.radius }}
      />

      <div className="mt-5 space-y-3">
        <FilterRow label={t("sessions.filter.type")}>
          {chip(t("sessions.type.all"), href({ type: undefined }), !sp.type)}
          {TYPE_CHIPS.map((ty) => chip(t(`sessions.type.${ty}` as MessageKey), href({ type: ty }), sp.type === ty))}
        </FilterRow>
        <FilterRow label={t("sessions.filter.when")}>
          {WHEN.map((w) => chip(t(`sessions.when.${w}` as MessageKey), href({ when: w === "any" ? undefined : w }), when === w))}
        </FilterRow>
        <FilterRow label={t("sessions.filter.language")}>
          {chip(t("sessions.lang.any"), href({ lang: undefined }), !sp.lang)}
          {LANG_CHIPS.map((l) => chip(t(`lang.${l}` as MessageKey), href({ lang: l }), sp.lang === l))}
        </FilterRow>
        <FilterRow label={t("sessions.filter.mode")}>
          {chip(t("sessions.mode.any"), href({ mode: undefined }), !sp.mode)}
          {SESSION_MODES.map((m) => chip(t(`sessions.mode.${m}` as MessageKey), href({ mode: m }), sp.mode === m))}
        </FilterRow>
      </div>

      <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold text-muted">
          {showingSaved ? null : tf(lang, "sessions.results", { n: results.length })}
          {!showingSaved && placeLine ? ` · ${placeLine}` : null}
        </p>
        {showingSaved ? (
          <Link href={href({ view: undefined })} className="inline-flex min-h-11 items-center rounded-xl px-3 font-bold text-teal hover:bg-teal-soft">
            {t("sessions.showAll")}
          </Link>
        ) : (
          <Link href={href({ view: "saved" })} className="inline-flex min-h-11 items-center rounded-xl px-3 font-bold text-teal hover:bg-teal-soft">
            {tf(lang, "sessions.showSaved", { n: saved.size })}
          </Link>
        )}
      </div>

      {outcome.areaNotFound ? (
        <p className="mb-4 rounded-xl bg-paper px-4 py-3 text-sm font-semibold text-muted">{tf(lang, "sessions.areaUnknown", { area: input.area ?? "" })}</p>
      ) : !outcome.origin ? (
        <p className="mb-4 rounded-xl bg-paper px-4 py-3 text-sm font-semibold text-muted">{t("sessions.noArea")}</p>
      ) : null}

      {results.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {results.map((r) => (
            <li key={r.id}>
              <SessionCard result={r} lang={lang} locale={dateLocale[lang]} saved={saved.has(r.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-2xl border border-line bg-card p-6 text-center">
          <p className="font-bold">{showingSaved ? t("sessions.emptySaved") : t("sessions.empty")}</p>
          {!showingSaved ? (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {chip(t("sessions.emptyAnyDay"), href({ when: undefined }), false)}
              {chip(t("sessions.emptyAllTypes"), href({ type: undefined, lang: undefined, mode: undefined }), false)}
              {chip(t("sessions.emptyWider"), href({ radius: String(MAX_RADIUS_KM) }), false)}
            </div>
          ) : null}
        </div>
      )}

      <footer className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-4 text-sm text-muted">
        <span className="font-semibold">{t("sessions.confirmNote")}</span>
        {anyDemo ? <DemoBadge label={t("app.demoData")} /> : null}
      </footer>
    </>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-20 shrink-0 text-sm font-bold text-muted">{label}</span>
      <div className="-my-1 flex min-w-0 gap-2 overflow-x-auto py-1">{children}</div>
    </div>
  );
}
