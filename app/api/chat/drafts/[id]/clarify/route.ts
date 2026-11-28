import { z } from "zod";
import { draftRoute, jsonOr422 } from "@/lib/chat/draft-route";
import { answerClarify } from "@/lib/manno/drafts";

const schema = z.object({ value: z.string().min(1).max(20) });

export const POST = draftRoute(async (parentId, draftId, req) => answerClarify(parentId, draftId, (await jsonOr422(req, schema)).value));
