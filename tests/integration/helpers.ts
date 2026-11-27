import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { signSession } from "@/lib/auth/session";

export const hasDb = Boolean(process.env.DATABASE_URL_TEST);

/** A throwaway parent + child in the test DB, with a session token. */
export async function makeFamily(label: string) {
  const parent = await prisma.parent.create({
    data: {
      name: `Test ${label}`,
      email: `it-${label}-${randomUUID()}@example.test`,
      passwordHash: "not-used-in-these-tests",
      consentAt: new Date(),
    },
  });
  const child = await prisma.child.create({ data: { parentId: parent.id, firstName: `Kid${label}` } });
  const token = await signSession({ parentId: parent.id, role: "parent" });
  return { parent, child, token };
}

export async function removeFamilies(ids: string[]) {
  await prisma.parent.deleteMany({ where: { id: { in: ids } } });
}
