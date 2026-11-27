// Minimal in-memory stand-in for the Prisma calls used by Phase 1 route handlers.
// Lets auth tests run without PostgreSQL. Mirrors: unique lowercase email, parent→child cascade.
import { randomUUID } from "node:crypto";

type Row = Record<string, unknown> & { id: string };

const parents = new Map<string, Row>();
const children = new Map<string, Row>();

function pick(row: Row | undefined, select?: Record<string, boolean>) {
  if (!row) return null;
  if (!select) return { ...row };
  return Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, row[k]]));
}

function matches(row: Row, where: Record<string, unknown>) {
  return Object.entries(where).every(([k, v]) => row[k] === v);
}

export class FakeUniqueError extends Error {
  code = "P2002";
}

export const fakePrisma = {
  parent: {
    async findUnique({ where, select }: { where: { id?: string; email?: string }; select?: Record<string, boolean> }) {
      const row = where.id ? parents.get(where.id) : [...parents.values()].find((p) => p.email === where.email);
      return pick(row, select);
    },
    async create({ data, select }: { data: Record<string, unknown>; select?: Record<string, boolean> }) {
      if ([...parents.values()].some((p) => p.email === data.email)) throw new FakeUniqueError("unique");
      const row: Row = { id: randomUUID(), role: "parent", area: null, lat: null, lng: null, ...data };
      parents.set(row.id, row);
      return pick(row, select);
    },
    async update({ where, data, select }: { where: { id: string }; data: Record<string, unknown>; select?: Record<string, boolean> }) {
      const row = parents.get(where.id);
      if (!row) throw new Error("not found");
      Object.assign(row, data);
      return pick(row, select);
    },
    async delete({ where }: { where: { id: string } }) {
      parents.delete(where.id);
      for (const [id, c] of children) if (c.parentId === where.id) children.delete(id);
      return null;
    },
  },
  child: {
    async findMany({ where, select }: { where: Record<string, unknown>; select?: Record<string, boolean> }) {
      return [...children.values()].filter((c) => matches(c, where)).map((c) => pick(c, select));
    },
    async findFirst({ where, select }: { where: Record<string, unknown>; select?: Record<string, boolean> }) {
      return pick([...children.values()].find((c) => matches(c, where)), select);
    },
    async count({ where }: { where: Record<string, unknown> }) {
      return [...children.values()].filter((c) => matches(c, where)).length;
    },
    async create({ data, select }: { data: Record<string, unknown>; select?: Record<string, boolean> }) {
      const row: Row = { id: randomUUID(), homePracticeGoals: [], ...data };
      children.set(row.id, row);
      return pick(row, select);
    },
    async updateMany({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) {
      const rows = [...children.values()].filter((c) => matches(c, where));
      rows.forEach((r) => Object.assign(r, data));
      return { count: rows.length };
    },
  },
};

export const fakeStore = {
  parents,
  children,
  reset() {
    parents.clear();
    children.clear();
  },
};
