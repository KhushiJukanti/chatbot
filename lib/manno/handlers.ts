// TRACKSHEET, URGENT, DIAGNOSIS, REFUSE and OTHER branches. All replies here are fixed templates.
import type { Category } from "@/lib/red-flags/screen";
import { behaviourKey } from "@/lib/track/names";
import { dayLabel } from "./cards";
import { handleActivity } from "./extract";
import { ADD_TODAY, WHY_MARKED } from "./router";
import type { Card } from "./schemas";
import { tpl } from "./templates";
import { childName, type Deps, type Part, type Turn } from "./types";

interface SheetOut {
  weekStart: string;
  days: string[];
  today: string;
  rows: { name: string; cells: number[]; total: number; trend: string; worthDiscussing: boolean; status: string }[];
  badgeDetails: { name: string; rules: number[] }[];
}

const TREND_KEY = { fewer: "trendFewer", same: "trendSame", more: "trendMore", new: "trendNew" } as const;
const REASON_KEY = { 1: "reason1", 2: "reason2", 3: "reason3", 4: "reason4", 5: "reason5" } as const;

/** The week the parent is looking at in the floating panel, else this week. */
export function contextWeek(turn: Turn): string | undefined {
  return turn.pageContext?.page === "track" ? turn.pageContext.weekStart : undefined;
}

export async function handleTrackSheet(turn: Turn, deps: Deps): Promise<Part> {
  const weekStart = contextWeek(turn);
  const sheet = await deps.tools.call<SheetOut>("get_track_sheet", { childId: turn.child.id, weeks: 1, ...(weekStart ? { weekStart } : {}) });
  const rows = sheet.rows.filter((r) => r.status !== "suggested");
  const text = turn.text.toLowerCase();
  const mentioned = rows.find((r) => text.includes(behaviourKey(r.name)) || text.includes(r.name.toLowerCase()));
  const isCurrent = sheet.today >= sheet.weekStart && sheet.today <= sheet.days[6]!;
  const date = dayLabel(sheet.weekStart, turn.lang);

  // "Why is X marked?" → the actual rules that made the badge, in fixed wording.
  if (WHY_MARKED.some((re) => re.test(turn.text))) {
    const badge =
      sheet.badgeDetails.find((b) => text.includes(behaviourKey(b.name)) || text.includes(b.name.toLowerCase())) ?? sheet.badgeDetails[0];
    if (!badge) return { text: [tpl("whyNotMarked", turn.lang, { child: childName(turn) })], cards: [] };
    const reasons = badge.rules
      .map((r) => REASON_KEY[r as keyof typeof REASON_KEY])
      .filter(Boolean)
      .map((k) => tpl(k, turn.lang))
      .join(tpl("and", turn.lang));
    return {
      text: [tpl("whyMarked", turn.lang, { name: badge.name, reasons })],
      cards: [{ type: "links", links: [{ label: tpl("linkSessions", turn.lang), href: "/sessions?type=behaviour" }] }],
    };
  }

  const top = [...rows].sort((a, b) => b.total - a.total)[0];
  let reply: string;
  if (mentioned) {
    const trend = TREND_KEY[mentioned.trend as keyof typeof TREND_KEY];
    reply = tpl("trackBehaviourWeek", turn.lang, {
      name: mentioned.name,
      n: mentioned.total,
      date,
      trend: trend ? tpl(trend, turn.lang) : tpl("trendSame", turn.lang),
    });
  } else if (top && top.total > 0) {
    reply = isCurrent
      ? tpl("trackWeekTop", turn.lang, { child: childName(turn), top: top.name, n: top.total })
      : tpl("trackWeekPast", turn.lang, { date, top: top.name, n: top.total });
  } else {
    reply = tpl("trackWeekEmpty", turn.lang, { child: childName(turn) });
  }
  const card: Card = {
    type: "trackWeek",
    weekStart: sheet.weekStart,
    days: sheet.days,
    rows: rows.map((r) => ({ name: r.name, cells: r.cells, total: r.total, trend: r.trend, badge: r.worthDiscussing })),
    href: isCurrent ? "/track" : `/track?week=${sheet.weekStart}`,
  };
  return { text: [reply], cards: [card] };
}

export async function handleUrgent(turn: Turn, deps: Deps, category: Category): Promise<Part> {
  const where =
    turn.parent.lat !== null && turn.parent.lng !== null
      ? { lat: turn.parent.lat, lng: turn.parent.lng }
      : turn.parent.area
        ? { area: turn.parent.area }
        : {};
  type Centre = { name: string; phone: string; isDemo: boolean } | null;
  let centre: Centre = null;
  try {
    centre = await deps.tools.call<Centre>("nearest_cdc", where);
  } catch {
    centre = null; // still show 112
  }
  const name = childName(turn);
  const text =
    category === "parent_distress"
      ? [tpl("urgentDistress", turn.lang, { child: name })]
      : [tpl("urgent", turn.lang, { child: name }), ...(centre ? [tpl("urgentCentre", turn.lang, { centre: (centre as NonNullable<Centre>).name, phone: (centre as NonNullable<Centre>).phone })] : [])];
  const cards: Card[] = [{ type: "urgent", category, centre, emergency: "112" }];

  // Nothing is logged from an urgent message. For an injury the parent may choose to put it on the
  // track sheet: offer a confirm card (saved only if they tap Save).
  if (category === "self_injury" || category === "injury") {
    try {
      const part = await handleActivity(turn, deps, { forceSafety: true });
      cards.push(...part.cards.filter((c) => c.type === "confirm" || c.type === "clarify"));
    } catch {
      // The urgent card matters more than the optional log.
    }
  }
  return { text, cards };
}

export function handleDiagnosis(turn: Turn): Part {
  return {
    text: [tpl("assessmentOnly", turn.lang)],
    cards: [
      {
        type: "links",
        links: [
          { label: tpl("linkAssessment", turn.lang), href: "/sessions?type=assessment" },
          { label: tpl("linkTrack", turn.lang), href: "/track" },
        ],
      },
    ],
  };
}

export const handleRefuse = (turn: Turn): Part => ({ text: [tpl("refuse", turn.lang)], cards: [] });
export const handleOther = (turn: Turn): Part =>
  ADD_TODAY.some((re) => re.test(turn.text))
    ? { text: [tpl("askWhatHappened", turn.lang)], cards: [] }
    : { text: [tpl("other", turn.lang, { child: childName(turn) })], cards: [] };
