"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { dateLocale, tf, translator, type MessageKey } from "@/lib/i18n";
import type { Lang } from "@/lib/validation/auth";
import { addDays, formatDay } from "@/lib/track/dates";
import type { EntryRow, Sheet, SheetRow } from "@/lib/track/sheet";
import { Button, Card, PageHeader } from "@/components/ui";
import { EntryDialog, type BehaviourOption } from "./EntryDialog";

const DAY_KEYS: MessageKey[] = ["day.mon", "day.tue", "day.wed", "day.thu", "day.fri", "day.sat", "day.sun"];

function cellClass(count: number) {
  if (count === 0) return "bg-white text-muted/60";
  if (count === 1) return "bg-teal/15 text-ink";
  if (count <= 3) return "bg-teal/35 text-ink";
  return "bg-teal/70 text-white";
}

interface Props {
  lang: Lang;
  child: { id: string; firstName: string; nickname: string | null };
  childOptions: { id: string; firstName: string; nickname: string | null }[];
  sheet: Sheet;
  behaviours: BehaviourOption[];
  thisMonday: string;
}

type DialogState = { mode: "add"; date: string; behaviourId?: string } | { mode: "edit"; entry: EntryRow } | null;

export function TrackSheetView({ lang, child, childOptions, sheet, behaviours, thisMonday }: Props) {
  const t = translator(lang);
  const router = useRouter();
  const locale = dateLocale[lang];
  const [selectedDay, setSelectedDay] = useState<string | null>(sheet.isCurrentWeek ? sheet.today : null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [busy, setBusy] = useState(false);

  const childName = child.nickname || child.firstName;
  const childQuery = childOptions.length > 1 ? `&child=${child.id}` : "";
  const weekHref = (ws: string) => `/track?week=${ws}${childQuery}`;
  const dayLabel = (iso: string) => formatDay(iso, locale);
  const defaultDate = selectedDay ?? (sheet.isCurrentWeek ? sheet.today : sheet.days[6]!);

  async function send(url: string, init: RequestInit) {
    setBusy(true);
    try {
      const res = await fetch(url, init);
      if (res.ok) router.refresh();
      return res.ok;
    } finally {
      setBusy(false);
    }
  }

  const deleteEntry = (e: EntryRow) =>
    window.confirm(t("track.deleteEntryConfirm")) && send(`/api/track/entries?id=${e.id}`, { method: "DELETE" });
  const setStatus = (id: string, status: "active" | "paused") =>
    send("/api/track/behaviours", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
  const deleteBehaviour = (b: BehaviourOption) =>
    window.confirm(tf(lang, "track.deleteBehaviourConfirm", { name: b.name })) &&
    send(`/api/track/behaviours?id=${b.id}`, { method: "DELETE" });

  const dayEntries = selectedDay ? sheet.entries.filter((e) => e.date === selectedDay) : [];
  const isEmpty = sheet.rows.length === 0;

  return (
    <>
      <PageHeader title={t("track.title")} subtitle={childName} />

      {childOptions.length > 1 ? (
        <div className="mb-4 flex flex-wrap gap-2">
          {childOptions.map((c) => (
            <Link
              key={c.id}
              href={`/track?child=${c.id}`}
              aria-current={c.id === child.id ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 font-bold ${
                c.id === child.id ? "border-teal bg-teal-soft text-teal-dark" : "border-line bg-white"
              }`}
            >
              {c.nickname || c.firstName}
            </Link>
          ))}
        </div>
      ) : null}

      {/* Week switcher + actions */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={weekHref(addDays(sheet.weekStart, -7))} aria-label={t("track.prevWeek")} className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-white text-lg font-bold hover:border-teal">
            ‹
          </Link>
          <p className="min-w-40 text-center font-extrabold">
            {sheet.isCurrentWeek ? t("track.thisWeek") : tf(lang, "track.weekOf", { date: dayLabel(sheet.weekStart) })}
            <span className="block text-xs font-semibold text-muted">
              {dayLabel(sheet.days[0]!)} – {dayLabel(sheet.days[6]!)}
            </span>
          </p>
          {sheet.isCurrentWeek ? (
            <span aria-hidden className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-paper text-lg text-muted/50">›</span>
          ) : (
            <Link href={weekHref(addDays(sheet.weekStart, 7))} aria-label={t("track.nextWeek")} className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-white text-lg font-bold hover:border-teal">
              ›
            </Link>
          )}
          {!sheet.isCurrentWeek ? (
            <Link href={weekHref(thisMonday)} className="inline-flex min-h-11 items-center rounded-xl px-3 font-bold text-teal hover:bg-teal-soft">
              {t("track.thisWeek")}
            </Link>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isEmpty ? <ExportMenu lang={lang} childId={child.id} /> : null}
          <Button onClick={() => setDialog({ mode: "add", date: defaultDate })}>{t("track.quickAdd")}</Button>
        </div>
      </div>

      {isEmpty ? (
        <Card className="text-center">
          <h2 className="text-xl font-extrabold">{t("track.empty")}</h2>
          <p className="mx-auto mt-2 max-w-md text-muted">{t("track.emptyHint")}</p>
          <Button className="mt-5" onClick={() => setDialog({ mode: "add", date: defaultDate })}>
            {t("track.quickAdd")}
          </Button>
        </Card>
      ) : (
        <div className="space-y-6">
          {sheet.badges.length ? (
            <div className="space-y-3">
              {sheet.badges.map((b) => (
                <div key={b.key} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-warm px-5 py-4 text-warm-ink">
                  <p className="font-semibold">{tf(lang, "track.badge.text", { name: b.name })}</p>
                  <Link href="/sessions?type=behaviour" className="inline-flex min-h-11 items-center rounded-xl border border-warm-ink/30 bg-white px-4 font-bold text-warm-ink hover:border-warm-ink">
                    {t("track.badge.link")}
                  </Link>
                </div>
              ))}
            </div>
          ) : null}

          <Card className="p-0">
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-muted">
                    <th scope="col" className="px-4 py-3 font-bold">{t("track.col.behaviour")}</th>
                    {sheet.days.map((d, i) => (
                      <th key={d} scope="col" className={`px-1 py-3 text-center font-bold ${d === sheet.today ? "text-teal" : ""}`}>
                        {t(DAY_KEYS[i]!)}
                        <span className="block text-xs font-semibold">{formatDay(d, locale, { day: "numeric" })}</span>
                      </th>
                    ))}
                    <th scope="col" className="px-4 py-3 text-right font-bold">{t("track.col.trend")}</th>
                  </tr>
                </thead>
                <tbody>
                  {sheet.rows.map((row) => (
                    <GridRow
                      key={row.key}
                      row={row}
                      lang={lang}
                      today={sheet.today}
                      selectedDay={selectedDay}
                      onSelect={setSelectedDay}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            <p className="flex items-center gap-2 border-t border-line px-4 py-3 text-xs text-muted">
              <span aria-hidden className="inline-block h-2 w-2 rounded-full bg-warm-ink" /> {t("track.strongLegend")}
            </p>
          </Card>

          {selectedDay ? (
            <Card>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold">{tf(lang, "track.dayDetails", { date: formatDay(selectedDay, locale, { weekday: "long", day: "numeric", month: "short" }) })}</h2>
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => setDialog({ mode: "add", date: selectedDay })} disabled={selectedDay > sheet.today}>
                    {t("track.quickAdd")}
                  </Button>
                  <Button variant="ghost" onClick={() => setSelectedDay(null)}>{t("common.close")}</Button>
                </div>
              </div>
              {dayEntries.length === 0 ? (
                <p className="text-muted">{t("track.noEntriesDay")}</p>
              ) : (
                <div className="relative overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-muted">
                        <th scope="col" className="py-2 pr-3 font-bold">{t("track.before")}</th>
                        <th scope="col" className="py-2 pr-3 font-bold">{t("track.col.behaviour")}</th>
                        <th scope="col" className="py-2 pr-3 font-bold">{t("track.after")}</th>
                        <th scope="col" className="py-2"><span className="sr-only">{t("common.edit")}</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {dayEntries.map((e) => (
                        <tr key={e.id} className="border-b border-line/70 align-top last:border-0">
                          <td className="py-3 pr-3">{e.before ?? "–"}</td>
                          <td className="py-3 pr-3">
                            <span className="font-bold">{e.behaviour}</span>
                            {e.isNewSkill ? <span className="ml-1" aria-label={t("track.firsts")}>⭐</span> : null}
                            <span className="block text-xs text-muted">
                              {[
                                e.timeOfDay ? t(`time.${e.timeOfDay}`) : null,
                                e.count > 1 ? `×${e.count}` : null,
                                e.intensity ? t(`intensity.${e.intensity}`) : null,
                              ].filter(Boolean).join(" · ")}
                            </span>
                          </td>
                          <td className="py-3 pr-3">{e.after ?? "–"}</td>
                          <td className="py-2 text-right whitespace-nowrap">
                            <Button variant="ghost" className="px-3" onClick={() => setDialog({ mode: "edit", entry: e })}>{t("common.edit")}</Button>
                            <Button variant="ghost" className="px-3 text-warm-ink hover:bg-warm" disabled={busy} onClick={() => deleteEntry(e)}>{t("common.delete")}</Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ) : null}

          <Card>
            <h2 className="mb-3 text-lg font-extrabold">{t("track.firsts")}</h2>
            {sheet.firsts.length ? (
              <ul className="flex flex-wrap gap-2">
                {sheet.firsts.map((f) => (
                  <li key={f.id} className="rounded-full bg-teal-soft px-4 py-2 text-sm font-bold text-teal-dark">
                    ⭐ {f.behaviour} <span className="font-semibold text-muted">· {dayLabel(f.date)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">{t("track.firstsEmpty")}</p>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 text-lg font-extrabold">{t("track.manage")}</h2>
            <ul className="divide-y divide-line">
              {behaviours.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    <span className="font-bold">{b.name}</span>{" "}
                    <span className="text-sm text-muted">· {t(`area.${b.area}`)} · {t(`dir.${b.direction}`)}</span>
                    {b.status === "paused" ? <span className="ml-2 rounded-full bg-paper px-2 py-0.5 text-xs font-bold text-muted">{t("track.paused")}</span> : null}
                  </span>
                  <span className="flex gap-1">
                    <Button variant="ghost" className="px-3" disabled={busy} onClick={() => setStatus(b.id, b.status === "paused" ? "active" : "paused")}>
                      {b.status === "paused" ? t("track.resume") : t("track.pause")}
                    </Button>
                    <Button variant="ghost" className="px-3 text-warm-ink hover:bg-warm" disabled={busy} onClick={() => deleteBehaviour(b)}>
                      {t("track.deleteBehaviour")}
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {dialog ? (
        <EntryDialog
          lang={lang}
          childId={child.id}
          behaviours={behaviours.filter((b) => b.status === "active")}
          today={sheet.today}
          state={dialog}
          onClose={() => setDialog(null)}
          onSaved={(date) => {
            setDialog(null);
            setSelectedDay(date >= sheet.weekStart && date <= sheet.days[6]! ? date : selectedDay);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}

function GridRow({
  row,
  lang,
  today,
  selectedDay,
  onSelect,
}: {
  row: SheetRow;
  lang: Lang;
  today: string;
  selectedDay: string | null;
  onSelect: (d: string) => void;
}) {
  const t = translator(lang);
  const locale = dateLocale[lang];
  return (
    <tr className={`border-b border-line/70 last:border-0 ${row.status === "paused" ? "opacity-60" : ""}`}>
      <th scope="row" className="max-w-56 px-4 py-2 text-left font-bold">
        {row.name}
        {row.badge ? (
          <span className="ml-2 inline-block rounded-full bg-warm px-2 py-0.5 text-xs font-bold text-warm-ink">{t("track.badge.short")}</span>
        ) : null}
        {row.status === "paused" ? <span className="ml-2 text-xs font-semibold text-muted">({t("track.paused")})</span> : null}
      </th>
      {row.cells.map((c) => {
        const future = c.date > today;
        const selected = c.date === selectedDay;
        return (
          <td key={c.date} className="px-1 py-1.5 text-center">
            <button
              type="button"
              disabled={future}
              onClick={() => onSelect(c.date)}
              aria-pressed={selected}
              aria-label={tf(lang, "track.cellLabel", { name: row.name, date: formatDay(c.date, locale, { weekday: "long", day: "numeric", month: "short" }), count: c.count })}
              className={`relative mx-auto grid h-11 w-11 place-items-center rounded-xl font-extrabold transition ${cellClass(c.count)} ${
                selected ? "ring-2 ring-teal ring-offset-1" : "border border-line/70"
              } ${future ? "cursor-default border-dashed bg-paper" : "hover:ring-2 hover:ring-teal/40"}`}
            >
              {c.count || ""}
              {c.strong ? <span aria-hidden className="absolute top-1 right-1 h-2 w-2 rounded-full bg-warm-ink" /> : null}
            </button>
          </td>
        );
      })}
      <td className="px-4 py-2 text-right font-bold whitespace-nowrap text-muted">{t(`track.trend.${row.trend}`)}</td>
    </tr>
  );
}

function ExportMenu({ lang, childId }: { lang: Lang; childId: string }) {
  const t = translator(lang);
  return (
    <details className="relative">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-xl border border-line bg-white px-4 font-bold hover:border-teal hover:text-teal">
        {t("track.export")}
      </summary>
      <div className="absolute right-0 z-10 mt-2 w-56 rounded-xl border border-line bg-white p-1 shadow-lg">
        {[2, 4].map((w) => (
          <a
            key={w}
            href={`/api/track/export?childId=${childId}&weeks=${w}`}
            download
            className="flex min-h-11 items-center rounded-lg px-3 font-bold hover:bg-teal-soft"
          >
            {t(w === 2 ? "track.export2" : "track.export4")}
          </a>
        ))}
      </div>
    </details>
  );
}
