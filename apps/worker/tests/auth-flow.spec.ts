import { describe, expect, it, vi } from "vitest";
import type { AuthMe } from "../src/lib/api";
import { readAuthReturn, resolveWorkerArrival, workerAccessFor } from "../src/lib/auth-flow";

const me = (role: string | null): AuthMe => ({
  email: "a@example.test",
  appUser: role === null ? null : { id: 1, role },
  profileKind: role === "WORKER" ? "worker" : null,
});
const deps = (account: AuthMe) => ({ hasSession: async () => true, fetchMe: vi.fn(async () => account) });
const google = readAuthReturn("https://x.test/work#access_token=abc");

describe("worker Google return", () => {
  it("sends a new user to onboarding", async () => {
    expect(await resolveWorkerArrival(google, deps(me(null)))).toEqual({ kind: "go", path: "/work/onboarding" });
  });

  it("leaves an existing worker on the home page", async () => {
    expect(await resolveWorkerArrival(google, deps(me("WORKER")))).toEqual({ kind: "stay" });
  });

  it("does nothing on an ordinary visit", async () => {
    const spies = deps(me(null));
    expect(await resolveWorkerArrival(readAuthReturn("https://x.test/work"), spies)).toEqual({ kind: "stay" });
    expect(spies.fetchMe).not.toHaveBeenCalled();
  });

  it("reports an OAuth error and an account failure", async () => {
    const denied = readAuthReturn("https://x.test/work#error_description=Access+denied");
    expect(await resolveWorkerArrival(denied, deps(me(null)))).toEqual({ kind: "error", error: "Access denied" });
    const down = { hasSession: async () => true, fetchMe: async () => Promise.reject(new Error("API down")) };
    expect(await resolveWorkerArrival(google, down)).toMatchObject({ kind: "error" });
  });
});

describe("worker-only pages", () => {
  it("admits workers, finishes new profiles and refuses other roles", () => {
    expect(workerAccessFor(me("WORKER"))).toEqual({ kind: "allow" });
    expect(workerAccessFor(me(null))).toEqual({ kind: "go", path: "/work/onboarding" });
    expect(workerAccessFor(me("BUSINESS"))).toEqual({ kind: "deny" });
  });
});
