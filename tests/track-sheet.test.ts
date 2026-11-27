import { describe, expect, it } from "vitest";
import { buildSheet, trendFor, type BehaviourRow, type EntryRow } from "@/lib/track/sheet";
import { addDays, mondayOf, todayISO } from "@/lib/track/dates";
import { pdfSafe, renderTrackPdf } from "@/lib/track/pdf";

const W = "2026-11-23"; // Monday
let n = 0;
const entry = (date: string, extra: Partial<EntryRow> = {}): EntryRow => ({
  id: `e${++n}`,
  trackedBehaviourId: "b1",
  behaviour: "Tantrums",
  area: "emotions",
  date,
  timeOfDay: null,
  count: 1,
  intensity: null,
  durationMin: null,
  before: null,
  after: null,
  isNewSkill: false,
  isLostSkill: false,
  ...extra,
});
const tantrums: BehaviourRow = { id: "b1", name: "Tantrums", nameLocal: null, area: "emotions", direction: "want_less", status: "active" };
const words: BehaviourRow = { id: "b2", name: "Says new words", nameLocal: null, area: "communication", direction: "want_more", status: "active" };

describe("dates", () => {
  it("weeks start on Monday in Asia/Kolkata", () => {
    expect(mondayOf("2026-11-29")).toBe("2026-11-23"); // Sunday → Monday
    expect(mondayOf("2026-11-23")).toBe("2026-11-23");
    // 20:00 UTC on Sunday is already Monday 01:30 in India.
    expect(todayISO(new Date("2026-11-29T20:00:00Z"))).toBe("2026-11-30");
  });
});

describe("buildSheet", () => {
  it("builds a Mon–Sun grid with counts, strong dots and totals", () => {
    const s = buildSheet({
      behaviours: [tantrums],
      entries: [entry(W, { count: 2 }), entry(W, { intensity: "strong" }), entry(addDays(W, 3))],
      weekStart: addDays(W, 2), // any day normalises to Monday
      today: addDays(W, 6),
    });
    expect(s.weekStart).toBe(W);
    expect(s.days).toHaveLength(7);
    const row = s.rows[0]!;
    expect(row.cells.map((c) => c.count)).toEqual([3, 0, 0, 1, 0, 0, 0]);
    expect(row.cells[0]!.strong).toBe(true);
    expect(row.cells[3]!.strong).toBe(false);
    expect(row.total).toBe(4);
    expect(s.entries).toHaveLength(3);
  });

  it("hides suggested behaviours from the grid", () => {
    const s = buildSheet({ behaviours: [{ ...tantrums, status: "suggested" }], entries: [], weekStart: W, today: W });
    expect(s.rows).toEqual([]);
  });

  it("shows untracked entries as their own row, grouped by name", () => {
    const s = buildSheet({
      behaviours: [],
      entries: [entry(W, { trackedBehaviourId: null, behaviour: "Hand flapping" }), entry(addDays(W, 1), { trackedBehaviourId: null, behaviour: "hand flapping" })],
      weekStart: W,
      today: addDays(W, 6),
    });
    expect(s.rows).toHaveLength(1);
    expect(s.rows[0]!.total).toBe(2);
  });

  it("compares a part-week with the same days of last week", () => {
    // Today is Wednesday. Last week: 2 on Mon–Wed, 10 on Thu–Sun. This week: 1 so far.
    const last = addDays(W, -7);
    const s = buildSheet({
      behaviours: [tantrums],
      entries: [entry(last, { count: 2 }), entry(addDays(last, 4), { count: 10 }), entry(W)],
      weekStart: W,
      today: addDays(W, 2),
    });
    expect(s.isCurrentWeek).toBe(true);
    expect(s.rows[0]!.trend).toBe("fewer"); // 1 vs 2, not 1 vs 12
  });

  it("trend labels", () => {
    expect(trendFor(0, 0)).toBe("none");
    expect(trendFor(3, 0)).toBe("new");
    expect(trendFor(2, 5)).toBe("fewer");
    expect(trendFor(5, 5)).toBe("same");
    expect(trendFor(6, 5)).toBe("more");
  });

  it("collects positive firsts from the last 4 weeks, newest first", () => {
    const s = buildSheet({
      behaviours: [words],
      entries: [
        entry(addDays(W, -30), { trackedBehaviourId: "b2", behaviour: "Old first", isNewSkill: true }),
        entry(addDays(W, -10), { trackedBehaviourId: "b2", behaviour: "Said 'ball'", isNewSkill: true }),
        entry(addDays(W, 1), { trackedBehaviourId: "b2", behaviour: "Said 'amma'", isNewSkill: true }),
      ],
      weekStart: W,
      today: addDays(W, 6),
    });
    expect(s.firsts.map((f) => f.behaviour)).toEqual(["Said 'amma'", "Said 'ball'"]);
  });

  it("puts the 'worth discussing' badge on the matching row (seed pattern 6 → 9 → 14)", () => {
    const entries = [
      ...Array.from({ length: 6 }, (_, i) => entry(addDays(W, -14 + i))),
      ...Array.from({ length: 7 }, (_, i) => entry(addDays(W, -7 + i), { count: i < 2 ? 2 : 1 })),
      ...Array.from({ length: 7 }, (_, i) => entry(addDays(W, i), { count: 2 })),
    ];
    const s = buildSheet({ behaviours: [tantrums, words], entries, weekStart: W, today: addDays(W, 6), weeks: 3 });
    expect(s.badges).toEqual([{ key: "b1", name: "Tantrums", rules: [3] }]);
    expect(s.rows[0]!.badge?.rules).toEqual([3]);
    expect(s.rows[1]!.badge).toBeNull();
    expect(s.summaries.map((w) => w.totals[0]!.total)).toEqual([6, 9, 14]);
  });
});

describe("PDF export", () => {
  it("replaces non-Latin text the built-in PDF font cannot draw", () => {
    expect(pdfSafe("TV switched off")).toBe("TV switched off");
    expect(pdfSafe("టీవీ ఆపేశాం")).toMatch(/another script/);
    expect(pdfSafe(null)).toBe("");
  });

  it("renders a valid PDF", async () => {
    const sheet = buildSheet({
      behaviours: [tantrums],
      entries: [entry(W, { before: "TV switched off", after: "Hugged", intensity: "strong" }), entry(W, { isNewSkill: true, behaviour: "First 'amma'" })],
      weekStart: W,
      today: addDays(W, 6),
    });
    const pdf = await renderTrackPdf({ childName: "Aarav", weeks: [sheet, sheet], generatedOn: addDays(W, 6) });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(1000);
  });
});
