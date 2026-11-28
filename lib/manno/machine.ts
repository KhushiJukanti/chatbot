// Manno's per-message flow as an XState v5 machine:
//   received → screening ─┬─ urgent → done
//                         └─ routing → handling (ACTIVITY → BEHAVIOUR → SESSIONS → TRACKSHEET → OTHER) → replying → done
// Saving happens later, only when the parent taps Save on the confirm card (see drafts.ts).
import { assign, createActor, fromPromise, setup, toPromise } from "xstate";
import { screen, type ScreenResult } from "@/lib/red-flags/screen";
import { handleActivity } from "./extract";
import { handleBehaviour } from "./feedback";
import { handleDiagnosis, handleOther, handleRefuse, handleTrackSheet, handleUrgent } from "./handlers";
import { route, type Route } from "./router";
import { handleSessions } from "./sessions";
import type { Card, MannoReply } from "./schemas";
import { tpl } from "./templates";
import type { Deps, Part, Turn } from "./types";

export interface MachineInput {
  turn: Turn;
  deps: Deps;
}

interface Ctx extends MachineInput {
  screen: ScreenResult | null;
  routes: Route[];
  parts: Part[];
}

async function runRoutes(turn: Turn, deps: Deps, routes: Route[]): Promise<Part[]> {
  const parts: Part[] = [];
  for (const r of routes) {
    switch (r) {
      case "REFUSE":
        parts.push(handleRefuse(turn));
        break;
      case "DIAGNOSIS":
        parts.push(handleDiagnosis(turn));
        break;
      case "ACTIVITY":
        parts.push(await handleActivity(turn, deps));
        break;
      case "BEHAVIOUR":
        parts.push(await handleBehaviour(turn, deps));
        break;
      case "SESSIONS":
        parts.push(await handleSessions(turn, deps));
        break;
      case "TRACKSHEET":
        parts.push(await handleTrackSheet(turn, deps));
        break;
      default:
        parts.push(handleOther(turn));
    }
  }
  return parts;
}

function compose(parts: Part[], lang: Turn["lang"], flagged: ScreenResult | null): MannoReply {
  const text = parts.flatMap((p) => p.text).filter(Boolean).join(" ");
  const cards: Card[] = parts.flatMap((p) => p.cards);
  return {
    text: text || tpl("notUnderstood", lang),
    cards,
    lang,
    flagged: flagged?.flagged ? { category: flagged.category ?? "unknown" } : null,
  };
}

export const mannoMachine = setup({
  types: {
    context: {} as Ctx,
    input: {} as MachineInput,
    output: {} as MannoReply,
  },
  actors: {
    screenMessage: fromPromise(async ({ input }: { input: MachineInput }) => screen(input.turn.text, input.deps.llm)),
    urgentReply: fromPromise(async ({ input }: { input: MachineInput & { screen: ScreenResult } }) => [
      await handleUrgent(input.turn, input.deps, input.screen.category ?? "injury"),
    ]),
    routeMessage: fromPromise(async ({ input }: { input: MachineInput }) => route(input.turn, input.deps)),
    handleRoutes: fromPromise(async ({ input }: { input: MachineInput & { routes: Route[] } }) =>
      runRoutes(input.turn, input.deps, input.routes),
    ),
  },
}).createMachine({
  id: "manno",
  context: ({ input }) => ({ ...input, screen: null, routes: [], parts: [] }),
  initial: "screening",
  states: {
    screening: {
      invoke: {
        src: "screenMessage",
        input: ({ context }) => ({ turn: context.turn, deps: context.deps }),
        onDone: [
          { guard: ({ event }) => event.output.flagged, target: "urgent", actions: assign({ screen: ({ event }) => event.output }) },
          { target: "routing", actions: assign({ screen: ({ event }) => event.output }) },
        ],
        // The screen itself never throws for model errors; anything else is a bug, so fail safe to urgent.
        onError: { target: "urgent", actions: assign({ screen: () => ({ flagged: true, category: "injury", source: null }) as ScreenResult }) },
      },
    },
    urgent: {
      invoke: {
        src: "urgentReply",
        input: ({ context }) => ({ turn: context.turn, deps: context.deps, screen: context.screen! }),
        onDone: { target: "replying", actions: assign({ parts: ({ event }) => event.output }) },
        onError: {
          target: "replying",
          actions: assign({
            parts: ({ context }) => [
              {
                text: [tpl("urgent", context.turn.lang, { child: context.turn.child.nickname || context.turn.child.firstName })],
                cards: [{ type: "urgent", category: context.screen?.category ?? "injury", centre: null, emergency: "112" } as Card],
              },
            ],
          }),
        },
      },
    },
    routing: {
      invoke: {
        src: "routeMessage",
        input: ({ context }) => ({ turn: context.turn, deps: context.deps }),
        onDone: { target: "handling", actions: assign({ routes: ({ event }) => event.output }) },
        onError: { target: "handling", actions: assign({ routes: () => ["OTHER"] as Route[] }) },
      },
    },
    handling: {
      invoke: {
        src: "handleRoutes",
        input: ({ context }) => ({ turn: context.turn, deps: context.deps, routes: context.routes }),
        onDone: { target: "replying", actions: assign({ parts: ({ event }) => event.output }) },
        onError: {
          target: "replying",
          actions: assign({ parts: ({ context }) => [{ text: [tpl("notUnderstood", context.turn.lang)], cards: [] }] }),
        },
      },
    },
    replying: { always: "done" },
    done: { type: "final" },
  },
  output: ({ context }) => compose(context.parts, context.turn.lang, context.screen),
});

export async function runManno(turn: Turn, deps: Deps): Promise<MannoReply & { routes: Route[] }> {
  const actor = createActor(mannoMachine, { input: { turn, deps } });
  let routes: Route[] = [];
  actor.subscribe((s) => {
    routes = s.context.routes;
  });
  actor.start();
  const out = await toPromise(actor);
  return { ...out, routes: out.flagged ? [] : routes };
}
