// CDC session search. Reads only the directory tables; every field returned comes straight from the DB.
// Rules: verified centres only; sessions valid in the date range AND meeting on a day inside it;
// sort by distance, then soonest. Online sessions ignore the radius (no travel needed).
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { addDays, dbDateToISO, mondayOf, todayISO } from "@/lib/track/dates";
import { haversineKm, resolveArea } from "./areas";
import type { SessionSearch } from "@/lib/validation/cdc";
import { WEEKDAYS } from "@/lib/validation/cdc";

export const DEFAULT_RANGE_DAYS = 28;

export type When = "any" | "this_week" | "next_week" | "weekends";

/** Turns a "when" chip into a concrete date range (and weekday filter). */
export function whenRange(when: When, today: string): { from: string; to: string; days?: string[] } {
  const monday = mondayOf(today);
  switch (when) {
    case "this_week":
      return { from: today, to: addDays(monday, 6) };
    case "next_week":
      return { from: addDays(monday, 7), to: addDays(monday, 13) };
    case "weekends":
      return { from: today, to: addDays(today, DEFAULT_RANGE_DAYS - 1), days: ["sat", "sun"] };
    default:
      return { from: today, to: addDays(today, DEFAULT_RANGE_DAYS - 1) };
  }
}

const weekdayOf = (iso: string) => WEEKDAYS[(new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7]!;

/** First date in [from, to] ∩ [validFrom, validTo] that falls on one of the session's days (and allowed days). */
export function nextOccurrence(
  s: { days: string[]; validFrom: string; validTo: string },
  from: string,
  to: string,
  allowedDays?: string[],
): string | null {
  const start = from > s.validFrom ? from : s.validFrom;
  const end = to < s.validTo ? to : s.validTo;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const wd = weekdayOf(d);
    if (s.days.includes(wd) && (!allowedDays?.length || allowedDays.includes(wd))) return d;
  }
  return null;
}

export interface SessionResult {
  id: string;
  type: string;
  title: string;
  ageMinMonths: number;
  ageMaxMonths: number;
  days: string[];
  startTime: string;
  endTime: string;
  mode: "in_person" | "online";
  languages: string[];
  feeText: string | null;
  seats: number | null;
  validFrom: string;
  validTo: string;
  nextDate: string;
  distanceKm: number | null;
  centre: { id: string; name: string; address: string; area: string; city: string; lat: number; lng: number; phone: string; isDemo: boolean };
}

export interface SearchOutcome {
  origin: { lat: number; lng: number; label: string; source: "location" | "area" } | null;
  areaNotFound: boolean;
  from: string;
  to: string;
  radiusKm: number;
  results: SessionResult[];
}

interface Row {
  id: string;
  type: string;
  title: string;
  ageMinMonths: number;
  ageMaxMonths: number;
  days: string[];
  startTime: string;
  endTime: string;
  mode: "in_person" | "online";
  languages: string[];
  feeText: string | null;
  seats: number | null;
  validFrom: Date;
  validTo: Date;
  centreId: string;
  centreName: string;
  address: string;
  area: string;
  city: string;
  lat: number;
  lng: number;
  phone: string;
  isDemo: boolean;
  distanceKm: number | null;
}

/** Point to measure from: explicit lat/lng, else a known place in the area text, else a verified centre's area. */
async function findOrigin(input: SessionSearch): Promise<SearchOutcome["origin"]> {
  if (input.lat !== undefined && input.lng !== undefined) {
    return { lat: input.lat, lng: input.lng, label: "location", source: "location" };
  }
  const place = resolveArea(input.area);
  if (place) return { lat: place.lat, lng: place.lng, label: place.name, source: "area" };
  if (input.area) {
    const words = input.area.split(/[,]/).map((w) => w.trim()).filter((w) => w.length >= 3);
    for (const w of words) {
      const c = await prisma.cdcCentre.findFirst({
        where: { verified: true, area: { equals: w, mode: "insensitive" } },
        select: { lat: true, lng: true, area: true },
      });
      if (c) return { lat: c.lat, lng: c.lng, label: c.area, source: "area" };
    }
  }
  return null;
}

export async function searchSessions(input: SessionSearch, today = todayISO()): Promise<SearchOutcome> {
  const from = input.from ?? today;
  const to = input.to ?? addDays(from, DEFAULT_RANGE_DAYS - 1);
  const origin = await findOrigin(input);

  const distance = origin
    ? Prisma.sql`(6371 * 2 * asin(sqrt(
        power(sin(radians(c.lat - ${origin.lat}) / 2), 2) +
        cos(radians(${origin.lat})) * cos(radians(c.lat)) * power(sin(radians(c.lng - ${origin.lng}) / 2), 2)
      )))`
    : Prisma.sql`NULL::double precision`;

  const filters: Prisma.Sql[] = [
    Prisma.sql`c.verified = true`,
    Prisma.sql`s."validFrom" <= ${to}::date`,
    Prisma.sql`s."validTo" >= ${from}::date`,
  ];
  if (input.type) filters.push(Prisma.sql`s.type::text = ${input.type}`);
  if (input.mode) filters.push(Prisma.sql`s.mode::text = ${input.mode}`);
  if (input.language) filters.push(Prisma.sql`${input.language} = ANY(s.languages)`);
  if (input.days?.length) filters.push(Prisma.sql`s.days && ${input.days}::text[]`);

  const rows = await prisma.$queryRaw<Row[]>`
    SELECT * FROM (
      SELECT s.id, s.type::text AS type, s.title, s."ageMinMonths", s."ageMaxMonths", s.days,
             s."startTime", s."endTime", s.mode::text AS mode, s.languages, s."feeText", s.seats,
             s."validFrom", s."validTo",
             c.id AS "centreId", c.name AS "centreName", c.address, c.area, c.city, c.lat, c.lng, c.phone, c."isDemo",
             ${distance} AS "distanceKm"
      FROM "CdcSession" s
      JOIN "CdcCentre" c ON c.id = s."centreId"
      WHERE ${Prisma.join(filters, " AND ")}
    ) q
    WHERE ${origin ? Prisma.sql`(q.mode = 'online' OR q."distanceKm" <= ${input.radiusKm})` : Prisma.sql`TRUE`}
  `;

  const results: SessionResult[] = [];
  for (const r of rows) {
    const validFrom = dbDateToISO(r.validFrom);
    const validTo = dbDateToISO(r.validTo);
    const nextDate = nextOccurrence({ days: r.days, validFrom, validTo }, from, to, input.days);
    if (!nextDate) continue;
    results.push({
      id: r.id,
      type: r.type,
      title: r.title,
      ageMinMonths: r.ageMinMonths,
      ageMaxMonths: r.ageMaxMonths,
      days: WEEKDAYS.filter((d) => r.days.includes(d)),
      startTime: r.startTime,
      endTime: r.endTime,
      mode: r.mode,
      languages: r.languages,
      feeText: r.feeText,
      seats: r.seats,
      validFrom,
      validTo,
      nextDate,
      distanceKm: r.distanceKm === null ? null : Math.round(r.distanceKm * 10) / 10,
      centre: {
        id: r.centreId,
        name: r.centreName,
        address: r.address,
        area: r.area,
        city: r.city,
        lat: r.lat,
        lng: r.lng,
        phone: r.phone,
        isDemo: r.isDemo,
      },
    });
  }

  results.sort(
    (a, b) =>
      (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) ||
      a.nextDate.localeCompare(b.nextDate) ||
      a.startTime.localeCompare(b.startTime) ||
      a.id.localeCompare(b.id),
  );

  return {
    origin,
    areaNotFound: Boolean(input.area) && !origin,
    from,
    to,
    radiusKm: input.radiusKm,
    results: results.slice(0, input.limit),
  };
}

/** Nearest verified centre (for the urgent card in Phase 4). Never invents one: null if none known. */
export async function nearestCentre(input: { lat?: number; lng?: number; area?: string }) {
  const origin = await findOrigin({ ...input, radiusKm: 25, limit: 1 } as SessionSearch);
  const centres = await prisma.cdcCentre.findMany({
    where: { verified: true },
    select: { id: true, name: true, phone: true, area: true, lat: true, lng: true, isDemo: true },
  });
  if (!centres.length || !origin) return null;
  return centres
    .map((c) => ({ ...c, distanceKm: Math.round(haversineKm(origin.lat, origin.lng, c.lat, c.lng) * 10) / 10 }))
    .sort((a, b) => a.distanceKm - b.distanceKm)[0]!;
}
