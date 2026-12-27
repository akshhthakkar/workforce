import { describe, expect, it } from "vitest";
import { PROBLEM_CONTENT_TYPE, problemDetailsSchema } from "../src/errors";

describe("problemDetailsSchema", () => {
  it("fills in the default problem type and validates a minimal problem", () => {
    const problem = problemDetailsSchema.parse({
      title: "Not Found",
      status: 404,
      requestId: "req_00000001",
    });
    expect(problem.type).toBe("about:blank");
    expect(problem.errors).toBeUndefined();
  });

  it("accepts full details with a machine code and field issues", () => {
    const problem = problemDetailsSchema.parse({
      type: "https://workforce.example/problems/shift-full",
      title: "Conflict",
      status: 409,
      detail: "The shift has no open slots.",
      instance: "/api/v1/bookings",
      code: "SHIFT_FULL",
      requestId: "req_00000002",
      errors: [{ field: "shiftId", issue: "shift is full" }],
    });
    expect(problem.code).toBe("SHIFT_FULL");
    expect(problem.errors?.[0]?.field).toBe("shiftId");
  });

  it("rejects a missing requestId, a non-positive status and empty field names", () => {
    expect(problemDetailsSchema.safeParse({ title: "x", status: 404 }).success).toBe(false);
    expect(problemDetailsSchema.safeParse({ title: "x", status: 0, requestId: "r" }).success).toBe(
      false,
    );
    expect(
      problemDetailsSchema.safeParse({
        title: "x",
        status: 404,
        requestId: "r",
        errors: [{ field: "", issue: "empty field is not a locator" }],
      }).success,
    ).toBe(false);
  });

  it("uses the registered problem content type", () => {
    expect(PROBLEM_CONTENT_TYPE).toBe("application/problem+json");
  });
});
