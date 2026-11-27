import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { apiError, parseBody } from "@/lib/api";
import { requestParent } from "@/lib/auth";
import { createChildSchema, toDateOnly, updateChildSchema } from "@/lib/validation/children";

const childSelect = { id: true, firstName: true, nickname: true, dob: true, homePracticeGoals: true } as const;
const unauthorized = () => apiError(401, "unauthorized", "Please log in");

export async function GET(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const children = await prisma.child.findMany({
    where: { parentId: parent.id },
    select: childSelect,
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ children });
}

export async function POST(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const parsed = await parseBody(req, createChildSchema);
  if ("response" in parsed) return parsed.response;
  const { firstName, nickname, dob } = parsed.data;

  const child = await prisma.child.create({
    data: { parentId: parent.id, firstName, nickname: nickname ?? null, dob: dob ? toDateOnly(dob) : null },
    select: childSelect,
  });
  return NextResponse.json({ child }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const parent = await requestParent(req);
  if (!parent) return unauthorized();
  const parsed = await parseBody(req, updateChildSchema);
  if ("response" in parsed) return parsed.response;
  const { id, dob, ...rest } = parsed.data;

  // Filter by parentId so a parent can never update another parent's child.
  const result = await prisma.child.updateMany({
    where: { id, parentId: parent.id },
    data: { ...rest, ...(dob !== undefined ? { dob: dob ? toDateOnly(dob) : null } : {}) },
  });
  if (result.count === 0) return apiError(404, "not_found", "Child not found");

  const child = await prisma.child.findFirst({ where: { id, parentId: parent.id }, select: childSelect });
  return NextResponse.json({ child });
}
