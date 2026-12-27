import { describe, expect, it, vi } from "vitest";
import { TaskHandlerRegistry, type TaskPayload } from "../src/queue/task-handlers";

const sampleTask: TaskPayload = {
  taskId: 1,
  taskType: "test.echo",
  refId: null,
  payload: null,
};

describe("TaskHandlerRegistry", () => {
  it("registers and resolves handlers", async () => {
    const registry = new TaskHandlerRegistry();
    const handler = vi.fn(async () => undefined);
    registry.register("test.echo", handler);

    const resolved = registry.get("test.echo");
    expect(resolved).toBe(handler);
    await resolved?.(sampleTask);
    expect(handler).toHaveBeenCalledOnce();
  });

  it("rejects duplicate registrations and returns undefined for unknown types", () => {
    const registry = new TaskHandlerRegistry();
    registry.register("test.echo", async () => undefined);

    expect(() => registry.register("test.echo", async () => undefined)).toThrowError(
      /already registered/,
    );
    expect(registry.get("test.missing")).toBeUndefined();
  });
});
