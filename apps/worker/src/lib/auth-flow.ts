import type { AuthMe } from "./api";

export type AuthReturn =
  | { kind: "google" }
  | { kind: "error"; message: string }
  | { kind: "none" };

/**
 * What the URL says about an OAuth redirect. Call it BEFORE creating the
 * Supabase client, which consumes and clears the hash.
 */
export function readAuthReturn(href: string): AuthReturn {
  const url = new URL(href);
  const hash = new URLSearchParams(url.hash.slice(1));
  const read = (name: string) => hash.get(name) ?? url.searchParams.get(name);

  const failure = read("error_description") ?? read("error");
  if (failure !== null) {
    return { kind: "error", message: failure };
  }
  if (hash.has("access_token") || url.searchParams.has("code")) {
    return { kind: "google" };
  }
  return { kind: "none" };
}

export type WorkerArrival =
  | { kind: "stay" }
  | { kind: "go"; path: string }
  | { kind: "error"; error: string };

export interface WorkerArrivalDeps {
  hasSession: () => Promise<boolean>;
  fetchMe: () => Promise<AuthMe>;
}

/** Finishes a Google sign-in that returned to /work. */
export async function resolveWorkerArrival(
  returned: AuthReturn,
  deps: WorkerArrivalDeps,
): Promise<WorkerArrival> {
  if (returned.kind === "error") {
    return { kind: "error", error: returned.message };
  }
  if (returned.kind === "none") {
    return { kind: "stay" };
  }
  try {
    if (!(await deps.hasSession())) {
      return { kind: "error", error: "Google sign-in didn't complete. Please try again." };
    }
    const me = await deps.fetchMe();
    return me.appUser === null ? { kind: "go", path: "/work/onboarding" } : { kind: "stay" };
  } catch (caught) {
    const reason = caught instanceof Error ? caught.message : "something went wrong";
    return { kind: "error", error: `You're signed in, but your account didn't load: ${reason}` };
  }
}

export type WorkerAccess = { kind: "allow" } | { kind: "go"; path: string } | { kind: "deny" };

/** Whether a signed-in account may see a worker-only page. */
export function workerAccessFor(me: AuthMe): WorkerAccess {
  if (me.appUser === null) {
    return { kind: "go", path: "/work/onboarding" };
  }
  return me.appUser.role === "WORKER" ? { kind: "allow" } : { kind: "deny" };
}
