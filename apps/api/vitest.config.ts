import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.spec.ts"],
    setupFiles: ["./tests/setup-env.ts"],
    // Integration specs boot queues and poll against live backends.
    hookTimeout: 120_000,
    testTimeout: 60_000,
  },
});
