import { describe, expect, it, vi } from "vitest";
import type { AuthMe } from "../src/lib/api";
import { accessFor, destinationFor, loadAccount, readAuthReturn, resolveArrival } from "../src/lib/auth-flow";

const me = (role: string | null, profileKind: AuthMe["profileKind"] = null): AuthMe => ({
  email: "a@example.test",
  appUser: role === null ? null : { id: 1, role },
  profileKind,
});
const deps = (account: AuthMe, email: string | null = "a@example.test") => ({
  sessionEmail: vi.fn(async () => email),
  fetchMe: vi.fn(async () => account),
});
const google = readAuthReturn("https://x.test/sign-in#access_token=abc");

describe("Google return", () => {
  it.each([
    ["a new user", me(null), "aal1", { kind: "go", path: "/business-onboarding" }],
    ["an existing business", me("BUSINESS", "business"), "aal1", { kind: "go", path: "/business" }],
    ["an existing worker", me("WORKER", "worker"), "aal1", { kind: "go", path: "/work" }],
    ["staff without two-factor", me("ADMIN"), "aal1", { kind: "mfa" }],
    ["staff with two-factor", me("OPERATIONS"), "aal2", { kind: "go", path: "/ops" }],
  ])("routes %s", async (_name, account, level, expected) => {
    const arrival = await resolveArrival(google, deps(account));
    expect(arrival).toEqual({ kind: "signed-in", me: account });
    expect(destinationFor(account, level)).toEqual(expected);
  });

  it("shows an OAuth error from the hash or the query without loading anything", async () => {
    for (const href of [
      "https://x.test/sign-in#error=access_denied&error_description=Access+denied",
      "https://x.test/sign-in?error_description=Access+denied",
    ]) {
      const spies = deps(me(null));
      expect(await resolveArrival(readAuthReturn(href), spies)).toEqual({ kind: "form", error: "Access denied" });
      expect(spies.fetchMe).not.toHaveBeenCalled();
    }
  });

  it("offers a retry when the account cannot be loaded", async () => {
    const failing = {
      sessionEmail: async () => "a@example.test",
      fetchMe: vi.fn().mockRejectedValueOnce(new Error("API down")).mockResolvedValue(me("BUSINESS", "business")),
    };
    const first = await resolveArrival(google, failing);
    expect(first).toMatchObject({ kind: "retry" });
    expect(failing.fetchMe).toHaveBeenCalledTimes(1);
    expect(await loadAccount(failing)).toMatchObject({ kind: "signed-in" });
  });

  it("asks before reusing a session when there was no Google return", async () => {
    const spies = deps(me("BUSINESS", "business"));
    const arrival = await resolveArrival(readAuthReturn("https://x.test/sign-in"), spies);
    expect(arrival).toEqual({ kind: "continue", email: "a@example.test" });
    expect(spies.fetchMe).not.toHaveBeenCalled();
  });

  it("recognises a code in the query as a return", () => {
    expect(readAuthReturn("https://x.test/sign-in?code=123")).toEqual({ kind: "google" });
  });
});

describe("area access", () => {
  it("lets only the right account in, and never sends it to sign out", () => {
    expect(accessFor(me("BUSINESS", "business"), "business", "aal1")).toEqual({ kind: "allow" });
    expect(accessFor(me("WORKER", "worker"), "business", "aal1")).toMatchObject({ kind: "deny", home: "/work" });
    expect(accessFor(me("WORKER", "worker"), "ops", "aal1")).toMatchObject({ kind: "deny", home: "/work" });
    expect(accessFor(me("ADMIN"), "ops", "aal1")).toEqual({ kind: "go", path: "/sign-in" });
    expect(accessFor(me("ADMIN"), "ops", "aal2")).toEqual({ kind: "allow" });
    expect(accessFor(me(null), "business", "aal1")).toEqual({ kind: "go", path: "/business-onboarding" });
  });
});
