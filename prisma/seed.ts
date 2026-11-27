// Demo seed. Safe to re-run: it only deletes rows it created (demo accounts and isDemo rows).
// DEMO DATA — TODO: review. Nothing here is real clinical content or a real CDC.
import { PrismaClient, type BehaviourArea, type Direction, type Intensity, type TimeOfDay } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DateTime } from "luxon";
import { randomUUID } from "node:crypto";
import { CENTRES } from "./seed-data/centres";
import { TIPS, TIP_SOURCE, TIP_TOPICS } from "./seed-data/tips";

const prisma = new PrismaClient();
const ZONE = "Asia/Kolkata";

// Public demo credentials, documented in README. Override with env vars if you like.
const DEMO_EMAIL = "demo@sethu.test";
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || "Demo@1234";
const ADMIN_EMAIL = "admin@sethu.test";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "Admin@1234";

const dateOnly = (d: DateTime) => new Date(`${d.toISODate()}T00:00:00.000Z`);

interface BehaviourPlan {
  name: string;
  area: BehaviourArea;
  direction: Direction;
  weeklyTotals: [number, number, number]; // two weeks ago, last week, this week
  abc?: { before: string; after: string }[];
  firsts?: { week: 0 | 1 | 2; behaviour: string }[];
}

const PLANS: BehaviourPlan[] = [
  {
    name: "Tantrums",
    area: "emotions",
    direction: "want_less",
    weeklyTotals: [6, 9, 14], // rises ≥ 50 % two weeks running → "worth discussing" badge in Phase 2
    abc: [
      { before: "TV switched off", after: "Hugged, calmed down in about 10 min" },
      { before: "Asked to leave the park", after: "Walked home holding hands" },
      { before: "Snack was finished", after: "Offered water, settled" },
      { before: "Bath time", after: "Sang a song, got into the bath" },
    ],
  },
  {
    name: "Night waking",
    area: "sleep",
    direction: "want_less",
    weeklyTotals: [3, 3, 2],
    abc: [{ before: "Late dinner", after: "Patted back to sleep" }],
  },
  {
    name: "Says new words",
    area: "communication",
    direction: "want_more",
    weeklyTotals: [2, 3, 4],
    firsts: [{ week: 1, behaviour: "Said 'ball' for the first time" }],
  },
  {
    name: "Plays alongside other kids",
    area: "social",
    direction: "want_more",
    weeklyTotals: [1, 2, 2],
    firsts: [{ week: 2, behaviour: "Shared a toy with a friend for the first time" }],
  },
];

const TIMES: TimeOfDay[] = ["morning", "afternoon", "evening", "night"];
const INTENSITIES: Intensity[] = ["mild", "moderate", "mild", "moderate", "strong"];

// Mixed weekday order so small counts don't all land at the start of the week.
const DAY_ORDER = [0, 3, 6, 2, 5, 1, 4];

/** Spread `total` events over the given days deterministically; `offset` varies the pattern per behaviour. */
function spread(total: number, days: DateTime[], offset: number): Map<string, number> {
  const order = DAY_ORDER.filter((d) => d < days.length);
  const out = new Map<string, number>();
  for (let i = 0; i < total; i++) {
    const day = days[order[(i + offset) % order.length]!]!;
    const key = day.toISODate()!;
    out.set(key, (out.get(key) ?? 0) + 1);
  }
  return out;
}

async function main() {
  const today = DateTime.now().setZone(ZONE).startOf("day");
  const thisMonday = today.startOf("week"); // Luxon weeks start on Monday

  // ---- reset demo rows only ----
  await prisma.parent.deleteMany({ where: { email: { in: [DEMO_EMAIL, ADMIN_EMAIL] } } });
  await prisma.cdcCentre.deleteMany({ where: { isDemo: true } });
  await prisma.approvedTip.deleteMany({ where: { isDemo: true } });

  // ---- accounts ----
  await prisma.parent.create({
    data: {
      name: "Sethu Admin (demo)",
      email: ADMIN_EMAIL,
      passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12),
      role: "admin",
      preferredLang: "en",
      consentAt: new Date(),
    },
  });

  const parent = await prisma.parent.create({
    data: {
      name: "Demo Parent",
      email: DEMO_EMAIL,
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
      preferredLang: "en",
      area: "Kukatpally, Hyderabad",
      lat: 17.4948,
      lng: 78.3996,
      consentAt: new Date(),
    },
  });

  const child = await prisma.child.create({
    data: {
      parentId: parent.id,
      firstName: "Aarav",
      nickname: "Aaru",
      dob: dateOnly(today.minus({ months: 40 })),
      homePracticeGoals: ["Name 3 animals in a picture book", "Wait for a turn in a simple game"],
    },
  });

  // ---- 4 tracked behaviours with 3 weeks of entries ----
  let entryCount = 0;
  for (const plan of PLANS) {
    const tracked = await prisma.trackedBehaviour.create({
      data: { childId: child.id, name: plan.name, area: plan.area, direction: plan.direction },
    });

    for (let w = 0; w < 3; w++) {
      const weekStart = thisMonday.minus({ weeks: 2 - w });
      const days = Array.from({ length: 7 }, (_, i) => weekStart.plus({ days: i })).filter((d) => d <= today);
      const perDay = spread(plan.weeklyTotals[w]!, days, PLANS.indexOf(plan) * 2);
      let k = 0;
      for (const [iso, count] of perDay) {
        const abc = plan.abc?.[k % plan.abc.length];
        await prisma.trackEntry.create({
          data: {
            childId: child.id,
            trackedBehaviourId: tracked.id,
            area: plan.area,
            behaviour: plan.name,
            date: new Date(`${iso}T00:00:00.000Z`),
            timeOfDay: TIMES[(k + w) % TIMES.length],
            count,
            intensity: plan.direction === "want_less" ? INTENSITIES[(k + w) % INTENSITIES.length] : null,
            before: abc?.before ?? null,
            after: abc?.after ?? null,
            source: "quick_add",
            clientMessageId: `seed-${randomUUID()}`,
          },
        });
        k++;
        entryCount++;
      }
      for (const first of plan.firsts?.filter((f) => f.week === w) ?? []) {
        await prisma.trackEntry.create({
          data: {
            childId: child.id,
            trackedBehaviourId: tracked.id,
            area: plan.area,
            behaviour: first.behaviour,
            date: dateOnly(days[Math.min(2, days.length - 1)]!),
            timeOfDay: "afternoon",
            count: 1,
            isNewSkill: true,
            source: "quick_add",
            clientMessageId: `seed-${randomUUID()}`,
          },
        });
        entryCount++;
      }
    }
  }

  // ---- approved tips: 12 per language ----
  const tipRows = (Object.keys(TIPS) as (keyof typeof TIPS)[]).flatMap((lang) =>
    TIPS[lang].map((text, i) => ({ topic: TIP_TOPICS[i]!, lang, text, source: TIP_SOURCE, isDemo: true })),
  );
  await prisma.approvedTip.createMany({ data: tipRows });

  // ---- 6 demo CDC centres with sessions ----
  let sessionCount = 0;
  for (const c of CENTRES) {
    await prisma.cdcCentre.create({
      data: {
        name: c.name,
        address: c.address,
        area: c.area,
        city: "Hyderabad",
        lat: c.lat,
        lng: c.lng,
        phone: c.phone,
        languages: c.languages,
        verified: c.verified,
        isDemo: true,
        sessions: {
          create: c.sessions.map(({ expired, ...s }) => ({
            ...s,
            validFrom: dateOnly(today.minus({ days: expired ? 120 : 30 })),
            validTo: dateOnly(expired ? today.minus({ days: 1 }) : today.plus({ days: 180 })),
          })),
        },
      },
    });
    sessionCount += c.sessions.length;
  }

  console.log(
    `Seeded: 2 accounts, child Aarav, ${PLANS.length} tracked behaviours, ${entryCount} track entries, ` +
      `${tipRows.length} tips, ${CENTRES.length} centres, ${sessionCount} sessions.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
