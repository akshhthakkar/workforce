import type { ExecutionContext } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { ipRateLimit } from "../src/common/ip-rate-limit";
import { StaffMfaGuard } from "../src/modules/identity/staff-mfa.guard";
import { isSchedulerCall } from "../src/queue/tasks.controller";

function call(limiter: ReturnType<typeof ipRateLimit>, path: string): number {
  let status = 200;
  const response = {
    setHeader: () => undefined,
    status: (code: number) => {
      status = code;
      return { type: () => ({ json: () => undefined }) };
    },
  } as unknown as Response;
  const next: NextFunction = vi.fn();
  limiter({ path, ip: "1.1.1.1", originalUrl: path } as Request, response, next);
  return status;
}

describe("address rate limit", () => {
  it("answers 429 past the limit but never for webhooks", () => {
    const limiter = ipRateLimit(2);
    expect([1, 2, 3].map(() => call(limiter, "/api/v1/jobs/feed"))).toEqual([200, 200, 429]);
    expect(call(limiter, "/api/v1/webhooks/razorpay")).toBe(200);
  });
});

describe("scheduler secret", () => {
  it("accepts only the exact bearer value", () => {
    const secret = "0123456789abcdef";
    expect(isSchedulerCall(`Bearer ${secret}`, secret)).toBe(true);
    expect(isSchedulerCall("Bearer wrong", secret)).toBe(false);
    expect(isSchedulerCall(`Bearer ${secret}`, undefined)).toBe(false);
  });
});

describe("two-factor requirement", () => {
  const context = (role: string): ExecutionContext =>
    ({
      getHandler: () => null,
      getClass: () => null,
      switchToHttp: () => ({
        getRequest: () => ({
          identity: { supabase: { authenticatorLevel: "aal1" }, appUser: { id: 1, role } },
        }),
      }),
    }) as unknown as ExecutionContext;
  const guard = new StaffMfaGuard({ getAllAndOverride: () => true } as never);

  it("still applies to every staff role, not to businesses", () => {
    expect(guard.canActivate(context("BUSINESS"))).toBe(true);
    for (const role of ["OPERATIONS", "FINANCE", "ADMIN"]) {
      expect(() => guard.canActivate(context(role))).toThrow();
    }
  });
});
