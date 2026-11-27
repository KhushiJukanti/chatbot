import { NextResponse, type NextRequest } from "next/server";
import { apiError, unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";
import { searchSessions } from "@/lib/cdc/search";
import { normaliseSearchParams, sessionSearchSchema } from "@/lib/validation/cdc";

/** GET /api/cdc/sessions?lat&lng&area&type&lang&from&to&mode&radius&days */
export async function GET(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const params = normaliseSearchParams(Object.fromEntries(req.nextUrl.searchParams.entries()));
  const parsed = sessionSearchSchema.safeParse(params);
  if (!parsed.success) {
    return apiError(422, "invalid_input", "Some fields are invalid", parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })));
  }
  const outcome = await searchSessions(parsed.data);
  return NextResponse.json({ ...outcome, note: "Timings can change, so please call to confirm." });
}
