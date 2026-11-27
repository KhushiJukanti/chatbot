import { redirect } from "next/navigation";
import { currentParent } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isValidISODate, mondayOf, todayISO } from "@/lib/track/dates";
import { loadSheet } from "@/lib/track/load";
import { TrackSheetView } from "@/components/track/TrackSheetView";

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ week?: string; child?: string }> }) {
  const parent = await currentParent();
  if (!parent) redirect("/login");
  const { week, child: childParam } = await searchParams;

  const children = await prisma.child.findMany({
    where: { parentId: parent.id },
    select: { id: true, firstName: true, nickname: true },
    orderBy: { createdAt: "asc" },
  });
  const child = children.find((c) => c.id === childParam) ?? children[0];
  if (!child) redirect("/onboarding/child");

  const today = todayISO();
  const thisMonday = mondayOf(today);
  // Never show future weeks.
  const requested = week && isValidISODate(week) ? mondayOf(week) : thisMonday;
  const weekStart = requested > thisMonday ? thisMonday : requested;

  const [sheet, behaviours] = await Promise.all([
    loadSheet(child.id, { weekStart, today }),
    prisma.trackedBehaviour.findMany({
      where: { childId: child.id, status: { not: "suggested" } },
      select: { id: true, name: true, area: true, direction: true, status: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return (
    <TrackSheetView
      key={`${child.id}-${weekStart}`}
      lang={parent.preferredLang}
      child={child}
      childOptions={children}
      sheet={sheet}
      behaviours={behaviours}
      thisMonday={thisMonday}
    />
  );
}
