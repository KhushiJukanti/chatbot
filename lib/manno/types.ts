import type { DateTime } from "luxon";
import type { LlmProvider } from "@/lib/llm/provider";
import type { SethuTools } from "@/lib/mcp/server";
import type { Lang } from "@/lib/validation/auth";
import type { Card, DraftPayload, Slots } from "./schemas";
import type { ParsedPageContext } from "@/lib/validation/chat";

export interface ConversationState {
  /** A sessions search waiting for the parent's area. */
  pendingSessions?: Partial<Slots> | null;
  /** Gentle "worth discussing" line shown: behaviour name (lowercase) → weekStart. */
  gentle?: Record<string, string>;
  /** trackSuggest card shown: behaviour name (lowercase) → weekStart. */
  suggested?: Record<string, string>;
}

export interface Turn {
  text: string;
  lang: Lang; // reply language
  headerLang: Lang;
  now: DateTime;
  messageClientId: string;
  parent: { id: string; area: string | null; lat: number | null; lng: number | null };
  child: { id: string; firstName: string; nickname: string | null };
  state: ConversationState;
  /** What the parent is viewing in the floating panel; defaults only, never a way around the rules. */
  pageContext?: ParsedPageContext | null;
}

export interface Deps {
  llm: LlmProvider;
  tools: SethuTools;
  createDraft: (payload: DraftPayload, status: "clarifying" | "confirming") => Promise<string>;
}

export interface Part {
  text: string[];
  cards: Card[];
}

export const childName = (t: Turn) => t.child.nickname || t.child.firstName;
