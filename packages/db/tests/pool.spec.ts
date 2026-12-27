import { describe, expect, it } from "vitest";
import { withPoolDefaults } from "../src/pool";

describe("withPoolDefaults", () => {
  it("caps the pool without disturbing the credentials", () => {
    const url = new URL(withPoolDefaults("postgresql://u:p%40ss@host:5432/db"));
    expect(url.searchParams.get("connection_limit")).toBe("5");
    expect(url.searchParams.get("pool_timeout")).toBe("20");
    expect(url.password).toBe("p%40ss");
  });

  it("respects the URL first, then the override", () => {
    expect(withPoolDefaults("postgresql://h/db?connection_limit=2", "9")).toContain("connection_limit=2");
    expect(withPoolDefaults("postgresql://h/db", "9")).toContain("connection_limit=9");
  });
});
