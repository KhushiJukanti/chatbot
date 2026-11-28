// After a draft is saved: a gentle "worth discussing" line (once per behaviour per week) and a
// trackSuggest card when an untracked behaviour came up on 3+ days in the last 14.
import type { SethuTools } from "@/lib/mcp/server";
import type { Lang } from "@/lib/validation/auth";
import type { Card, DraftPayload } from "./schemas";
import { tpl } from "./templates";
import type { ConversationState } from "./types";
import { behaviourKey } from "@/lib/track/names";

export const SUGGEST_MIN_DAYS = 3;

interface SheetOut {
  weekStart: string;
  rows: { name: string; worthDiscussing: boolean; tracked: boolean }[];
  untrackedRecent: { name: string; area: string; days: number }[];
}

export async function afterSave(
  tools: SethuTools,
  payload: DraftPayload,
  state: ConversationState,
  lang: Lang,
): Promise<{ text: string[]; cards: Card[] }> {
  const saved = payload.behaviours.filter((b) => b.addToTrack);
  if (!saved.length) return { text: [], cards: [] };
  const sheet = await tools.call<SheetOut>("get_track_sheet", { childId: payload.childId, weeks: 1 });
  const text: string[] = [];
  const cards: Card[] = [];
  state.gentle ??= {};
  state.suggested ??= {};

  for (const b of saved) {
    const name = b.trackedName ?? b.behaviour;
    const key = behaviourKey(name);
    const row = sheet.rows.find((r) => behaviourKey(r.name) === key);
    if (row?.worthDiscussing && state.gentle[key] !== sheet.weekStart) {
      state.gentle[key] = sheet.weekStart;
      text.push(tpl("gentle", lang, { name: row.name }));
    }
    if (!b.trackedName) {
      const recent = sheet.untrackedRecent.find((u) => behaviourKey(u.name) === key);
      if (recent && recent.days >= SUGGEST_MIN_DAYS && state.suggested[key] !== sheet.weekStart) {
        state.suggested[key] = sheet.weekStart;
        text.push(tpl("trackSuggest", lang, { name: recent.name, n: recent.days }));
        cards.push({
          type: "trackSuggest",
          childId: payload.childId,
          name: recent.name,
          area: recent.area,
          direction: "just_watch",
          days: recent.days,
        });
      }
    }
  }
  return { text, cards };
}
