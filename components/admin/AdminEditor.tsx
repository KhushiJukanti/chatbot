"use client";

import { useEffect, useState } from "react";
import { SESSION_MODES, SESSION_TYPES } from "@/lib/validation/cdc";
import { LANGS } from "@/lib/validation/auth";
import { todayISO } from "@/lib/track/dates";
import { DemoBadge } from "@/components/ui";
import { ResourceEditor, type Item, type ResourceConfig } from "./ResourceEditor";

const yesNo = (v: unknown) => (v ? "Yes" : "No");
const opts = (xs: readonly string[]) => xs.map((x) => ({ value: x, label: x.replace(/_/g, " ") }));

const centres: ResourceConfig = {
  title: "CDC centres",
  endpoint: "/api/admin/centres",
  listKey: "centres",
  defaults: { city: "Hyderabad", languages: ["en", "te"], verified: false, isDemo: true },
  fields: [
    { name: "name", label: "Name", type: "text" },
    { name: "phone", label: "Phone", type: "text", hint: "Shown on the Call button. Must be the centre's real number." },
    { name: "address", label: "Address", type: "text" },
    { name: "area", label: "Area", type: "text", hint: "e.g. Kukatpally" },
    { name: "city", label: "City", type: "text" },
    { name: "languages", label: "Languages", type: "list", hint: "Comma-separated codes: en, hi, te" },
    { name: "lat", label: "Latitude", type: "number" },
    { name: "lng", label: "Longitude", type: "number" },
    { name: "verified", label: "Verified (shown to parents)", type: "checkbox" },
    { name: "isDemo", label: "Demo data", type: "checkbox" },
  ],
  columns: [
    { label: "Name", render: (c) => <span className="font-bold">{String(c.name)}</span> },
    { label: "Area", render: (c) => String(c.area) },
    { label: "Phone", render: (c) => String(c.phone) },
    { label: "Sessions", render: (c) => String((c._count as { sessions?: number } | undefined)?.sessions ?? 0) },
    { label: "Verified", render: (c) => yesNo(c.verified) },
    { label: "Demo", render: (c) => (c.isDemo ? <DemoBadge label="Demo data" /> : "No") },
  ],
};

function sessionsConfig(centreOptions: { value: string; label: string }[]): ResourceConfig {
  const today = todayISO(); // Asia/Kolkata, not UTC
  return {
    title: "Sessions",
    endpoint: "/api/admin/sessions",
    listKey: "sessions",
    defaults: {
      centreId: centreOptions[0]?.value ?? "",
      type: "speech",
      mode: "in_person",
      days: ["mon"],
      languages: ["en"],
      startTime: "10:00",
      endTime: "11:00",
      ageMinMonths: 12,
      ageMaxMonths: 72,
      validFrom: today,
      validTo: today,
    },
    fields: [
      { name: "centreId", label: "Centre", type: "select", options: centreOptions },
      { name: "title", label: "Title", type: "text" },
      { name: "type", label: "Type", type: "select", options: opts(SESSION_TYPES) },
      { name: "mode", label: "Mode", type: "select", options: opts(SESSION_MODES) },
      { name: "days", label: "Days", type: "list", hint: "Comma-separated: mon, tue, wed, thu, fri, sat, sun" },
      { name: "languages", label: "Languages", type: "list", hint: "en, hi, te" },
      { name: "startTime", label: "Start time", type: "time" },
      { name: "endTime", label: "End time", type: "time" },
      { name: "ageMinMonths", label: "Min age (months)", type: "number" },
      { name: "ageMaxMonths", label: "Max age (months)", type: "number" },
      { name: "validFrom", label: "Valid from", type: "date" },
      { name: "validTo", label: "Valid to", type: "date" },
      { name: "feeText", label: "Fee", type: "text", optional: true },
      { name: "seats", label: "Seats", type: "number", optional: true },
    ],
    columns: [
      { label: "Title", render: (s) => <span className="font-bold">{String(s.title)}</span> },
      { label: "Centre", render: (s) => {
        const c = s.centre as { name: string; verified: boolean } | undefined;
        return <>{c?.name}{c && !c.verified ? <span className="ml-1 text-xs text-warm-ink">(unverified)</span> : null}</>;
      } },
      { label: "Type", render: (s) => String(s.type).replace(/_/g, " ") },
      { label: "When", render: (s) => `${(s.days as string[]).join(", ")} ${String(s.startTime)}–${String(s.endTime)}` },
      { label: "Valid", render: (s) => {
        const to = String(s.validTo).slice(0, 10);
        return <>{String(s.validFrom).slice(0, 10)} → {to}{to < today ? <span className="ml-1 text-xs text-warm-ink">(expired)</span> : null}</>;
      } },
    ],
  };
}

const tips: ResourceConfig = {
  title: "Approved tips",
  endpoint: "/api/admin/tips",
  listKey: "tips",
  defaults: { lang: "en", source: "DEMO DATA — TODO: review", isDemo: true },
  fields: [
    { name: "topic", label: "Topic", type: "text", hint: "lowercase, e.g. tantrums, sleep, transitions" },
    { name: "lang", label: "Language", type: "select", options: opts(LANGS) },
    { name: "text", label: "Tip text", type: "textarea" },
    { name: "source", label: "Source", type: "text" },
    { name: "isDemo", label: "Demo data", type: "checkbox" },
  ],
  columns: [
    { label: "Topic", render: (x) => <span className="font-bold">{String(x.topic)}</span> },
    { label: "Lang", render: (x) => String(x.lang) },
    { label: "Text", render: (x) => <span className="block max-w-md">{String(x.text)}</span> },
    { label: "Demo", render: (x) => (x.isDemo ? <DemoBadge label="Demo data" /> : "No") },
  ],
};

const TABS = ["centres", "sessions", "tips"] as const;

export function AdminEditor() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("centres");
  const [centreOptions, setCentreOptions] = useState<{ value: string; label: string }[]>([]);

  useEffect(() => {
    if (tab !== "sessions") return;
    void fetch("/api/admin/centres")
      .then((r) => r.json())
      .then((b: { centres: Item[] }) => setCentreOptions(b.centres.map((c) => ({ value: c.id, label: String(c.name) }))));
  }, [tab]);

  return (
    <>
      <div role="tablist" className="mb-5 flex gap-2">
        {TABS.map((x) => (
          <button
            key={x}
            role="tab"
            aria-selected={tab === x}
            onClick={() => setTab(x)}
            className={`min-h-11 rounded-xl px-4 font-bold capitalize ${tab === x ? "bg-teal text-white" : "border border-line bg-white hover:border-teal"}`}
          >
            {x}
          </button>
        ))}
      </div>
      {tab === "centres" ? <ResourceEditor config={centres} /> : null}
      {tab === "sessions" && centreOptions.length ? <ResourceEditor key="sessions" config={sessionsConfig(centreOptions)} /> : null}
      {tab === "tips" ? <ResourceEditor config={tips} /> : null}
    </>
  );
}
