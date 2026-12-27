import { describe, expect, it } from "vitest";
import { buttonVariants, cn } from "../src/button";

describe("cn", () => {
  it("resolves conflicting Tailwind classes, last one wins", () => {
    const merged = cn("px-2 py-1", "px-4");
    expect(merged).toContain("px-4");
    expect(merged).not.toContain("px-2");
  });

  it("passes non-conflicting classes through", () => {
    expect(cn("bg-brand", "rounded-lg")).toBe("bg-brand rounded-lg");
  });
});

describe("buttonVariants", () => {
  it("applies the primary defaults", () => {
    const classes = buttonVariants();
    expect(classes).toContain("bg-brand");
    expect(classes).toContain("h-11");
  });

  it("uses marigold with dark text for the action variant", () => {
    const classes = buttonVariants({ variant: "action", size: "lg" });
    expect(classes).toContain("bg-action");
    expect(classes).toContain("text-action-foreground");
    expect(classes).toContain("h-12");
  });

  it("stays reset-friendly for the ghost variant", () => {
    expect(buttonVariants({ variant: "ghost" })).toContain("hover:bg-brand/5");
  });
});
