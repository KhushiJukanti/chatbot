// Calendar helpers. All dates are "YYYY-MM-DD" strings in Asia/Kolkata; weeks start on Monday.
import { DateTime } from "luxon";

export const ZONE = "Asia/Kolkata";
export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const parse = (iso: string) => DateTime.fromISO(iso, { zone: ZONE });

export function todayISO(now: Date = new Date()): string {
  return DateTime.fromJSDate(now).setZone(ZONE).toISODate()!;
}

export function isValidISODate(iso: string): boolean {
  return ISO_DATE.test(iso) && parse(iso).isValid;
}

export function mondayOf(iso: string): string {
  return parse(iso).startOf("week").toISODate()!;
}

export function addDays(iso: string, n: number): string {
  return parse(iso).plus({ days: n }).toISODate()!;
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round(parse(b).diff(parse(a), "days").days);
}

export function weekDays(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

/** Prisma returns DATE columns as UTC-midnight Dates. */
export function dbDateToISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function isoToDbDate(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

export function formatDay(iso: string, locale = "en-IN", opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) {
  return new Intl.DateTimeFormat(locale, { ...opts, timeZone: "UTC" }).format(isoToDbDate(iso));
}
