import { describe, expect, it } from "vitest";
import { evaluateBadges, rulesFor, type RuleBehaviour, type RuleEntry } from "@/lib/track-rules";
import { addDays } from "@/lib/track/dates";

const W = "2026-11-23"; // a Monday
const B = (direction: RuleBehaviour["direction"] = "want_less"): RuleBehaviour => ({ key: "b1", name: "Tantrums", direction });
const E = (date: string, extra: Partial<RuleEntry> = {}): RuleEntry => ({
  key: "b1",
  date,
  area: "emotions",
  count: 1,
  intensity: null,
  isLostSkill: false,
  ...extra,
});
/** `n` total events spread one per day from `weekStart`, wrapping (max 7 days). */
const week = (weekStart: string, n: number, days = 7): RuleEntry[] =>
  n === 0 ? [] : Array.from({ length: Math.min(n, days) }, (_, i) => E(addDays(weekStart, i), { count: 0 })).map((e, i, arr) => ({
    ...e,
    count: Math.floor(n / arr.length) + (i < n % arr.length ? 1 : 0),
  }));

describe("rule 1: safety", () => {
  it("fires for any safety entry in the last 4 weeks", () => {
    expect(rulesFor(B(), [E(addDays(W, 2), { area: "safety" })], W)).toContain(1);
    expect(rulesFor(B(), [E(addDays(W, -21), { area: "safety" })], W)).toContain(1);
  });
  it("does not fire for older safety entries or other areas", () => {
    expect(rulesFor(B(), [E(addDays(W, -22), { area: "safety" })], W)).not.toContain(1);
    expect(rulesFor(B(), [E(W)], W)).not.toContain(1);
  });
  it("ignores future weeks", () => {
    expect(rulesFor(B(), [E(addDays(W, 7), { area: "safety" })], W)).not.toContain(1);
  });
});

describe("rule 2: lost skill", () => {
  it("fires for any isLostSkill entry in the last 4 weeks", () => {
    expect(rulesFor(B("want_more"), [E(addDays(W, -10), { isLostSkill: true })], W)).toContain(2);
  });
  it("does not fire without one", () => {
    expect(rulesFor(B("want_more"), [E(W)], W)).not.toContain(2);
  });
});

describe("rule 3: want_less up ≥ 50 % two weeks running (min 5/week)", () => {
  const series = (a: number, b: number, c: number) => [...week(addDays(W, -14), a), ...week(addDays(W, -7), b), ...week(W, c)];

  it("fires for 6 → 9 → 14 (exactly +50 % then +56 %)", () => {
    expect(rulesFor(B(), series(6, 9, 14), W)).toContain(3);
  });
  it("does not fire when one step is under 50 %", () => {
    expect(rulesFor(B(), series(6, 8, 14), W)).not.toContain(3);
    expect(rulesFor(B(), series(6, 9, 13), W)).not.toContain(3);
  });
  it("needs at least 5 in each of the last two weeks", () => {
    expect(rulesFor(B(), series(2, 4, 6), W)).not.toContain(3);
    expect(rulesFor(B(), series(2, 5, 8), W)).toContain(3);
  });
  it("needs a starting week with entries (no rise from zero)", () => {
    expect(rulesFor(B(), series(0, 6, 9), W)).not.toContain(3);
  });
  it("only applies to want_less behaviours", () => {
    expect(rulesFor(B("want_more"), series(6, 9, 14), W)).not.toContain(3);
    expect(rulesFor(B("just_watch"), series(6, 9, 14), W)).not.toContain(3);
  });
});

describe("rule 4: a new behaviour on ≥ 4 days in one week", () => {
  it("fires on 4 distinct days with nothing in the 4 weeks before", () => {
    expect(rulesFor(B("just_watch"), week(W, 4), W)).toContain(4);
  });
  it("does not fire on 3 days, or on 4 entries all on the same day", () => {
    expect(rulesFor(B("just_watch"), week(W, 3), W)).not.toContain(4);
    expect(rulesFor(B("just_watch"), [E(W, { count: 4 })], W)).not.toContain(4);
  });
  it("does not fire if the behaviour was seen in the previous 4 weeks", () => {
    expect(rulesFor(B("just_watch"), [E(addDays(W, -20)), ...week(W, 5)], W)).not.toContain(4);
  });
  it("counts as new again after more than 4 quiet weeks", () => {
    expect(rulesFor(B("just_watch"), [E(addDays(W, -29)), ...week(W, 5)], W)).toContain(4);
  });
  it("does not fire for behaviours the parent wants more of", () => {
    expect(rulesFor(B("want_more"), week(W, 5), W)).not.toContain(4);
  });
});

describe("rule 5: strong on ≥ 3 days in one week", () => {
  it("fires on 3 different days", () => {
    const es = [0, 2, 4].map((d) => E(addDays(W, d), { intensity: "strong" }));
    expect(rulesFor(B(), es, W)).toContain(5);
  });
  it("counts days, not entries", () => {
    const es = [E(W, { intensity: "strong" }), E(W, { intensity: "strong" }), E(addDays(W, 1), { intensity: "strong" })];
    expect(rulesFor(B(), es, W)).not.toContain(5);
  });
  it("ignores strong days in other weeks", () => {
    const es = [E(addDays(W, -1), { intensity: "strong" }), E(W, { intensity: "strong" }), E(addDays(W, 1), { intensity: "strong" })];
    expect(rulesFor(B(), es, W)).not.toContain(5);
  });
});

describe("evaluateBadges", () => {
  it("returns one badge per behaviour, only for behaviours that meet a rule", () => {
    const behaviours: RuleBehaviour[] = [B(), { key: "b2", name: "Night waking", direction: "want_less" }];
    const entries = [E(W, { area: "safety" }), E(W, { key: "b2" })];
    expect(evaluateBadges(behaviours, entries, W)).toEqual([{ key: "b1", name: "Tantrums", rules: [1] }]);
  });
  it("can list several rules for one behaviour", () => {
    const es = [0, 1, 2, 3].map((d) => E(addDays(W, d), { intensity: "strong", area: "safety" }));
    expect(evaluateBadges([B("just_watch")], es, W)[0]!.rules).toEqual([1, 4, 5]);
  });
});
