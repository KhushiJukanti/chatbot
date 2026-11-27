// Rule 1 (CI check): diagnostic words must never appear in any UI string, seed tip or page source.
// Manno replies are checked by the guardrail and evals in Phase 4.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const SCAN_DIRS = ["app", "components", "lib/i18n", "prisma/seed-data", "prisma/seed.ts"];

// English words from the spec plus their common Hindi / Telugu equivalents. TODO: review.
export const BANNED = [
  /\babnormal/i,
  /\bsymptom/i,
  /\bdisorder/i,
  /असामान्य/,
  /लक्षण/,
  /विकार/,
  /అసాధారణ/,
  /లక్షణ/,
  /రుగ్మత/,
];

function files(path: string): string[] {
  const full = join(ROOT, path);
  if (statSync(full).isFile()) return [full];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}

describe("banned diagnostic words", () => {
  const targets = SCAN_DIRS.flatMap(files).filter((f) => /\.(tsx?|json|md)$/.test(f));

  it("scans a non-trivial set of files", () => {
    expect(targets.length).toBeGreaterThan(15);
  });

  it.each(targets.map((f) => [relative(ROOT, f), f]))("%s contains no banned word", (_rel, file) => {
    const text = readFileSync(file, "utf8");
    for (const re of BANNED) expect(text, `matched ${re}`).not.toMatch(re);
  });
});
