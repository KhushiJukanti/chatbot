import { describe, expect, it } from "vitest";
import { haversineKm, resolveArea } from "@/lib/cdc/areas";
import { nextOccurrence, whenRange } from "@/lib/cdc/search";
import { normaliseSearchParams, sessionSearchSchema, tipInputSchema, sessionInputSchema } from "@/lib/validation/cdc";
import { formatAge, directionsHref, telHref } from "@/components/sessions/SessionCard";

const TODAY = "2026-11-25"; // Wednesday

describe("resolveArea", () => {
  it("finds the most specific place in free text", () => {
    expect(resolveArea("Kukatpally, Hyderabad")?.name).toBe("Kukatpally");
    expect(resolveArea("near KPHB colony")?.name).toBe("Kukatpally");
    expect(resolveArea("Hyderabad")?.name).toBe("Hyderabad");
    expect(resolveArea("కూకట్‌పల్లి")?.name).toBe("Kukatpally");
  });
  it("returns null for unknown places (never guesses)", () => {
    expect(resolveArea("Atlantis")).toBeNull();
    expect(resolveArea("")).toBeNull();
  });
});

describe("haversineKm", () => {
  it("matches known distances", () => {
    expect(haversineKm(17.4948, 78.3996, 17.4948, 78.3996)).toBe(0);
    const kukatpallyToSecunderabad = haversineKm(17.4948, 78.3996, 17.4399, 78.4983);
    expect(kukatpallyToSecunderabad).toBeGreaterThan(11.5);
    expect(kukatpallyToSecunderabad).toBeLessThan(12.5);
  });
});

describe("whenRange", () => {
  it("this week = today to Sunday", () => expect(whenRange("this_week", TODAY)).toEqual({ from: TODAY, to: "2026-11-29" }));
  it("next week = next Monday to Sunday", () => expect(whenRange("next_week", TODAY)).toEqual({ from: "2026-11-30", to: "2026-12-06" }));
  it("weekends = next 4 weeks, Sat/Sun only", () =>
    expect(whenRange("weekends", TODAY)).toEqual({ from: TODAY, to: "2026-12-22", days: ["sat", "sun"] }));
  it("any = next 4 weeks", () => expect(whenRange("any", TODAY)).toEqual({ from: TODAY, to: "2026-12-22" }));
});

describe("nextOccurrence", () => {
  const s = { days: ["mon", "thu"], validFrom: "2026-11-01", validTo: "2026-12-31" };
  it("returns the first matching weekday in range", () => {
    expect(nextOccurrence(s, TODAY, "2026-12-22")).toBe("2026-11-26"); // Thursday
  });
  it("respects the allowed-days filter", () => {
    expect(nextOccurrence(s, TODAY, "2026-12-22", ["sat", "sun"])).toBeNull();
  });
  it("returns null when the session isn't valid on any day in range", () => {
    expect(nextOccurrence({ ...s, validTo: "2026-11-24" }, TODAY, "2026-12-22")).toBeNull();
    expect(nextOccurrence({ ...s, validFrom: "2027-01-01", validTo: "2027-02-01" }, TODAY, "2026-12-22")).toBeNull();
    // Valid range overlaps, but only on days the session doesn't meet (Wed only).
    expect(nextOccurrence({ ...s, validFrom: TODAY, validTo: TODAY }, TODAY, "2026-12-22")).toBeNull();
  });
});

describe("validation", () => {
  it("accepts the spec's short query names", () => {
    const p = sessionSearchSchema.parse(normaliseSearchParams({ lang: "te", radius: "25", type: "speech", area: "" }));
    expect(p).toMatchObject({ language: "te", radiusKm: 25, type: "speech" });
    expect(p.area).toBeUndefined();
  });
  it("caps the radius at 25 km and rejects lat without lng", () => {
    expect(sessionSearchSchema.safeParse({ radiusKm: 100 }).success).toBe(false);
    expect(sessionSearchSchema.safeParse({ lat: 17.4 }).success).toBe(false);
  });
  it("rejects tips with diagnostic words", () => {
    const base = { topic: "tantrums", lang: "en", source: "test", isDemo: true };
    expect(tipInputSchema.safeParse({ ...base, text: "Stay close and calm." }).success).toBe(true);
    expect(tipInputSchema.safeParse({ ...base, text: "This symptom will pass." }).success).toBe(false);
  });
  it("rejects sessions that end before they start", () => {
    const r = sessionInputSchema.safeParse({
      centreId: "00000000-0000-4000-8000-000000000000", type: "speech", title: "X group", ageMinMonths: 12, ageMaxMonths: 60,
      days: ["mon"], startTime: "11:00", endTime: "10:00", mode: "in_person", languages: ["en"], validFrom: "2026-01-01", validTo: "2026-12-31",
    });
    expect(r.success).toBe(false);
  });
});

describe("card helpers", () => {
  it("formats ages in months then years", () => {
    expect(formatAge(18, "en")).toBe("18 mo");
    expect(formatAge(60, "en")).toBe("5 yrs");
    expect(formatAge(30, "en")).toBe("2½ yrs");
    expect(formatAge(60, "te")).toBe("5 ఏళ్ళు");
  });
  it("builds Call and Directions links from directory data only", () => {
    expect(telHref("040-0000-0001")).toBe("tel:04000000001");
    expect(directionsHref(17.4948, 78.3996)).toBe("https://www.google.com/maps/dir/?api=1&destination=17.4948,78.3996");
  });
});
