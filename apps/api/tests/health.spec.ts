import { Controller, Get, NotFoundException } from "@nestjs/common";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ENV } from "../src/common/tokens";
import { AllExceptionsFilter } from "../src/common/http-exception.filter";
import { createLogger } from "../src/common/logger";
import { RequestIdInterceptor } from "../src/common/request-id.interceptor";
import type { Env } from "../src/config/env";
import { APP_NAME, HealthController } from "../src/modules/health/health.controller";
import { HealthService } from "../src/modules/health/health.service";

/** Minimal, fully valid environment for the module under test. */
const testEnv: Env = {
  NODE_ENV: "test",
  PORT: 4000,
  LOG_LEVEL: "fatal",
  APP_VERSION: "0.1.0-test",
  DATABASE_URL: "postgresql://test/test",
};

/** Routes that exist only to exercise the error contract end to end. */
@Controller("probe")
class ProbeErrorController {
  @Get("boom")
  boom(): never {
    throw new Error("secret-internal-detail");
  }

  @Get("missing")
  missing(): never {
    throw new NotFoundException("Shift not found");
  }
}

describe("health and error contract (HTTP)", () => {
  let app: INestApplication;
  const checkDatabase = vi.fn(async (): Promise<boolean> => true);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController, ProbeErrorController],
      providers: [
        { provide: ENV, useValue: testEnv },
        { provide: HealthService, useValue: { checkDatabase } },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    app.useGlobalFilters(new AllExceptionsFilter(createLogger("fatal")));
    app.useGlobalInterceptors(new RequestIdInterceptor());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("reports liveness with service and version", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: "ok",
      service: APP_NAME,
      version: testEnv.APP_VERSION,
    });
    expect(String(response.headers["x-request-id"])).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("reuses a well-formed incoming request id", async () => {
    const response = await request(app.getHttpServer())
      .get("/api/v1/health")
      .set("x-request-id", "req_echo_1234");
    expect(response.headers["x-request-id"]).toBe("req_echo_1234");
  });

  it("reports readiness when the database answers", async () => {
    checkDatabase.mockResolvedValue(true);
    const response = await request(app.getHttpServer()).get("/api/v1/health/ready");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: "ready",
      service: APP_NAME,
      version: testEnv.APP_VERSION,
    });
  });

  it("returns a problem document when the database is unreachable", async () => {
    checkDatabase.mockResolvedValue(false);
    const response = await request(app.getHttpServer()).get("/api/v1/health/ready");
    expect(response.status).toBe(503);
    expect(String(response.headers["content-type"])).toContain("application/problem+json");
    expect(response.body).toMatchObject({
      title: "Service Unavailable",
      status: 503,
      requestId: response.headers["x-request-id"],
    });
  });

  it("maps domain exceptions to problem details", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/probe/missing");
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      title: "Not Found",
      status: 404,
      detail: "Shift not found",
    });
  });

  it("hides internals behind a clean 500 problem document", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/probe/boom");
    expect(response.status).toBe(500);
    expect(response.body.title).toBe("Internal Server Error");
    expect(JSON.stringify(response.body)).not.toContain("secret-internal-detail");
  });
});
