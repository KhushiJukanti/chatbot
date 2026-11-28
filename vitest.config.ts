import { defineConfig } from "vitest/config";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** Reads one key from .env without loading the rest (keeps the dev DATABASE_URL out of tests). */
function fromDotEnv(key: string): string | undefined {
  if (!existsSync(".env")) return undefined;
  const line = readFileSync(".env", "utf8").split(/\r?\n/).find((l) => l.startsWith(`${key}=`));
  return line?.slice(key.length + 1).trim() || undefined;
}

// Integration tests use DATABASE_URL_TEST (a separate database). Without it they are skipped.
const testDb = process.env.DATABASE_URL_TEST ?? fromDotEnv("DATABASE_URL_TEST") ?? "";
const llm = {
  LLM_PROVIDER: process.env.LLM_PROVIDER ?? fromDotEnv("LLM_PROVIDER") ?? "",
  LLM_API_KEY: process.env.LLM_API_KEY ?? fromDotEnv("LLM_API_KEY") ?? "",
  LLM_MODEL: process.env.LLM_MODEL ?? fromDotEnv("LLM_MODEL") ?? "",
};
if (testDb) process.env.DATABASE_URL_TEST = testDb; // visible to globalSetup (same process)

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
    env: {
      AUTH_SECRET: "test-secret-at-least-32-characters-long!!",
      TZ: "Asia/Kolkata",
      DATABASE_URL: testDb,
      DATABASE_URL_TEST: testDb,
      ...llm,
    },
  },
});
