// TRACKSHEET, URGENT, DIAGNOSIS, REFUSE and OTHER branches. All replies here are fixed templates.
import type { Category } from "@/lib/red-flags/screen";
import { handleActivity } from "./extract";
import type { Card } from "./schemas";
import { tpl } from "./templates";
import { childName, type Deps, type Part, type Turn } from "./types";

interface SheetOut {
  weekStart: string;
  days: string[];
  rows: { name: string; cells: number[]; total: number; trend: string; worthDiscussing: boolean; status: string }[];
}

export async function handleTrackSheet(turn: Turn, deps: Deps): Promise<Part> {
  const sheet = await deps.tools.call<SheetOut>("get_track_sheet", { childId: turn.child.id, weeks: 1 });
  const rows = sheet.rows.filter((r) => r.status !== "suggested");
  const top = [...rows].sort((a, b) => b.total - a.total)[0];
  const text =
    top && top.total > 0
      ? tpl("trackWeekTop", turn.lang, { child: childName(turn), top: top.name, n: top.total })
      : tpl("trackWeekEmpty", turn.lang, { child: childName(turn) });
  const card: Card = {
    type: "trackWeek",
    weekStart: sheet.weekStart,
    days: sheet.days,
    rows: rows.map((r) => ({ name: r.name, cells: r.cells, total: r.total, trend: r.trend, badge: r.worthDiscussing })),
    href: "/track",
  };
  return { text: [text], cards: [card] };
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
export const handleOther = (turn: Turn): Part => ({ text: [tpl("other", turn.lang, { child: childName(turn) })], cards: [] });
