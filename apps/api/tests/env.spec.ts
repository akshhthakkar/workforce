import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env";

describe("loadEnv", () => {
  it("applies defaults for a minimal environment", () => {
    expect(loadEnv({ DATABASE_URL: "postgresql://localhost/workforce" })).toEqual({
      NODE_ENV: "development",
      PORT: 4000,
      LOG_LEVEL: "info",
      APP_VERSION: "0.1.0",
      DATABASE_URL: "postgresql://localhost/workforce",
    });
  });

  it("coerces PORT and accepts an explicit environment", () => {
    expect(
      loadEnv({
        NODE_ENV: "production",
        PORT: "9999",
        LOG_LEVEL: "debug",
        APP_VERSION: "1.2.3",
        DATABASE_URL: "postgresql://db",
      }),
    ).toEqual({
      NODE_ENV: "production",
      PORT: 9999,
      LOG_LEVEL: "debug",
      APP_VERSION: "1.2.3",
      DATABASE_URL: "postgresql://db",
    });
  });

  it("fails fast, listing every issue", () => {
    expect(() => loadEnv({})).toThrowError(/Invalid API environment configuration/);
    expect(() => loadEnv({})).toThrowError(/DATABASE_URL/);
    expect(() => loadEnv({ DATABASE_URL: "x", PORT: "abc" })).toThrowError(/PORT/);
    expect(() => loadEnv({ DATABASE_URL: "x", PORT: "70000" })).toThrowError(/PORT/);
    expect(() => loadEnv({ DATABASE_URL: "x", NODE_ENV: "staging" })).toThrowError(/NODE_ENV/);
  });
});
