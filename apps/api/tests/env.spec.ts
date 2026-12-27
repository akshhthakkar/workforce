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

describe("loadEnv blank values", () => {
  it("treats an empty optional variable as unset", () => {
    const env = loadEnv({ DATABASE_URL: "postgresql://x/x", REDIS_URL: "", SUPABASE_ANON_KEY: "" });
    expect(env.REDIS_URL).toBeUndefined();
    expect(env.SUPABASE_ANON_KEY).toBeUndefined();
  });

  it("still requires DATABASE_URL when it is blank", () => {
    expect(() => loadEnv({ DATABASE_URL: "" })).toThrow(/DATABASE_URL/);
  });
});
