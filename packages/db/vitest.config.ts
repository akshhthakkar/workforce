import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.spec.ts"],
    setupFiles: ["./tests/setup-env.ts"],
    // Integration specs apply migrations before running.
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
