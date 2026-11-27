import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiError, unauthorized } from "@/lib/api";
import { requestParent } from "@/lib/auth";
import { isoToDbDate, todayISO } from "@/lib/track/dates";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return apiError(404, "not_found", "Centre not found");

  // Unverified centres are invisible to parents.
  const centre = await prisma.cdcCentre.findFirst({
    where: { id, verified: true },
    select: {
      id: true, name: true, address: true, area: true, city: true, lat: true, lng: true, phone: true, languages: true, isDemo: true,
      sessions: {
        where: { validTo: { gte: isoToDbDate(todayISO()) } },
        select: { id: true, type: true, title: true, ageMinMonths: true, ageMaxMonths: true, days: true, startTime: true, endTime: true, mode: true, languages: true, feeText: true, seats: true },
        orderBy: { title: "asc" },
      },
    },
  });
  if (!centre) return apiError(404, "not_found", "Centre not found");
  return NextResponse.json({ centre, note: "Timings can change, so please call to confirm." });
}
