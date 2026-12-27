import { describe, expect, it } from "vitest";
import {
  MAX_TASK_ATTEMPTS,
  redactUrlCredentials,
  retryBackoffMs,
  taskJobId,
} from "../src/queue/queue-core";

describe("taskJobId", () => {
  it("is stable and attempt-scoped", () => {
    expect(taskJobId(1, 0)).toBe("scheduled-task-1-attempt-0");
    expect(taskJobId(41, 2)).toBe("scheduled-task-41-attempt-2");
  });
});

describe("retryBackoffMs", () => {
  it("starts at one minute and doubles", () => {
    expect(retryBackoffMs(1)).toBe(60_000);
    expect(retryBackoffMs(2)).toBe(120_000);
    expect(retryBackoffMs(3)).toBe(240_000);
  });

  it("never returns below the floor or above the cap", () => {
    expect(retryBackoffMs(0)).toBe(60_000);
    expect(retryBackoffMs(-5)).toBe(60_000);
    expect(retryBackoffMs(6)).toBe(30 * 60_000);
    expect(retryBackoffMs(100)).toBe(30 * 60_000);
  });
});

describe("redactUrlCredentials", () => {
  it("keeps URLs without credentials untouched", () => {
    expect(redactUrlCredentials("redis://red-abc123:6379")).toBe("redis://red-abc123:6379");
  });

  it("strips credentials before logging", () => {
    expect(redactUrlCredentials("redis://:secret@host:6379")).toBe("redis://***@host:6379");
    expect(redactUrlCredentials("redis://user:pass@host:6379/0")).toBe("redis://***@host:6379/0");
  });
});

describe("constants", () => {
  it("caps attempts at a sane small number", () => {
    expect(MAX_TASK_ATTEMPTS).toBeGreaterThanOrEqual(1);
    expect(MAX_TASK_ATTEMPTS).toBeLessThanOrEqual(10);
  });
});
