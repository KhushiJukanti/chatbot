import { draftRoute } from "@/lib/chat/draft-route";
import { undoDraft } from "@/lib/manno/drafts";

export const POST = draftRoute((parentId, draftId) => undoDraft(parentId, draftId));
