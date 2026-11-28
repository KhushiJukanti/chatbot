import { defineConfig } from "vitest/config";
import base from "./vitest.config";

// Evals call the real LLM, so they run on their own (pnpm eval), one case at a time.
export default defineConfig({
  resolve: base.resolve,
  test: {
    ...base.test,
    include: ["evals/**/*.eval.test.ts"],
    testTimeout: 300_000,
    fileParallelism: false,
    sequence: { concurrent: false },
  },
});
