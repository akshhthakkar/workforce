import { describe, expect, it } from "vitest";
import { cursorPageSchema, cursorQuerySchema } from "../src/pagination";

describe("cursorQuerySchema", () => {
  it("defaults the limit and allows an absent cursor", () => {
    expect(cursorQuerySchema.parse({})).toEqual({ cursor: undefined, limit: 25 });
  });

  it("coerces a numeric string limit and validates its bounds", () => {
    expect(cursorQuerySchema.parse({ limit: "50" }).limit).toBe(50);
    expect(cursorQuerySchema.safeParse({ limit: 0 }).success).toBe(false);
    expect(cursorQuerySchema.safeParse({ limit: 101 }).success).toBe(false);
    expect(cursorQuerySchema.safeParse({ limit: "abc" }).success).toBe(false);
  });

  it("rejects an empty cursor but accepts an opaque one", () => {
    expect(cursorQuerySchema.safeParse({ cursor: "" }).success).toBe(false);
    expect(cursorQuerySchema.parse({ cursor: "cj0xMg" }).cursor).toBe("cj0xMg");
  });
});

describe("cursorPageSchema", () => {
  it("round-trips a page with items, cursor and count", () => {
    const page = cursorPageSchema.parse({
      items: [{ id: 1 }, { id: 2 }],
      nextCursor: "cj0y",
      hasNextPage: true,
      totalCount: 57,
    });
    expect(page.totalCount).toBe(57);
    expect(page.items).toHaveLength(2);
  });

  it("allows an end-of-list page and rejects a negative count", () => {
    expect(
      cursorPageSchema.parse({ items: [], nextCursor: null, hasNextPage: false }).nextCursor,
    ).toBeNull();
    expect(
      cursorPageSchema.safeParse({
        items: [],
        nextCursor: null,
        hasNextPage: false,
        totalCount: -1,
      }).success,
    ).toBe(false);
  });
});
