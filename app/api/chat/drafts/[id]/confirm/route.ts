import { draftRoute, jsonOr422 } from "@/lib/chat/draft-route";
import { confirmBodySchema, confirmDraft } from "@/lib/manno/drafts";

/** Save: the only way chat-extracted data is written (Rule 5). */
export const POST = draftRoute(async (parentId, draftId, req) => confirmDraft(parentId, draftId, await jsonOr422(req, confirmBodySchema)));
