import { BadRequestException, ConflictException, NotFoundException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { problemFromException } from "../src/common/problem-details";

describe("problemFromException", () => {
  it("maps a plain-message exception to problem details", () => {
    const problem = problemFromException(
      new NotFoundException("Shift not found"),
      "/api/v1/jobs/1",
      "req_00000001",
    );
    expect(problem).toMatchObject({
      type: "about:blank",
      title: "Not Found",
      status: 404,
      detail: "Shift not found",
      instance: "/api/v1/jobs/1",
      requestId: "req_00000001",
    });
    expect(problem.code).toBeUndefined();
  });

  it("joins validation messages into the detail", () => {
    const problem = problemFromException(
      new BadRequestException({
        message: ["limit must be at most 100", "cursor must be non-empty"],
        error: "Bad Request",
        statusCode: 400,
      }),
      "/api/v1/jobs",
      "req_00000002",
    );
    expect(problem.status).toBe(400);
    expect(problem.title).toBe("Bad Request");
    expect(problem.detail).toBe("limit must be at most 100; cursor must be non-empty");
  });

  it("carries machine-readable codes for API errors", () => {
    const problem = problemFromException(
      new ConflictException({ code: "SHIFT_FULL", message: "The shift has no open slots" }),
      "/api/v1/bookings",
      "req_00000003",
    );
    expect(problem.code).toBe("SHIFT_FULL");
    expect(problem.status).toBe(409);
    expect(problem.detail).toBe("The shift has no open slots");
  });
});
