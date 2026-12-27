import { isStaffRole, type AuthMe } from "./api";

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

export type Destination = { kind: "mfa" } | { kind: "go"; path: string };

/** Where a signed-in account belongs. Workers share this origin, under /work. */
export function destinationFor(me: AuthMe, assuranceLevel: string | null): Destination {
  if (me.appUser === null) {
    return { kind: "go", path: "/business-onboarding" };
  }
  const { role } = me.appUser;
  if (isStaffRole(role)) {
    return assuranceLevel === "aal2" ? { kind: "go", path: "/ops" } : { kind: "mfa" };
  }
  if (role === "WORKER") {
    return { kind: "go", path: "/work" };
  }
  return { kind: "go", path: me.profileKind === "business" ? "/business" : "/business-onboarding" };
}

export interface ArrivalDeps {
  /** The signed-in email, or null without a session. */
  sessionEmail: () => Promise<string | null>;
  fetchMe: () => Promise<AuthMe>;
}

export type Arrival =
  | { kind: "form"; error: string | null }
  | { kind: "continue"; email: string }
  | { kind: "signed-in"; me: AuthMe }
  | { kind: "retry"; error: string };

const messageOf = (caught: unknown): string =>
  caught instanceof Error ? caught.message : "something went wrong";

/** Loads the account behind a session; a failure can be retried, never loops. */
export async function loadAccount(deps: ArrivalDeps): Promise<Arrival> {
  try {
    return { kind: "signed-in", me: await deps.fetchMe() };
  } catch (caught) {
    return { kind: "retry", error: `You're signed in, but your account didn't load: ${messageOf(caught)}` };
  }
}

/** What the sign-in page should do when it opens. */
export async function resolveArrival(returned: AuthReturn, deps: ArrivalDeps): Promise<Arrival> {
  if (returned.kind === "error") {
    return { kind: "form", error: returned.message };
  }
  let email: string | null;
  try {
    email = await deps.sessionEmail();
  } catch (caught) {
    return { kind: "form", error: messageOf(caught) };
  }
  if (returned.kind === "google") {
    return email === null
      ? { kind: "form", error: "Google sign-in didn't complete. Please try again." }
      : loadAccount(deps);
  }
  return email === null ? { kind: "form", error: null } : { kind: "continue", email };
}

export type Area = "business" | "ops";

export type Access =
  | { kind: "allow" }
  | { kind: "go"; path: string }
  | { kind: "deny"; message: string; home: string };

/** Whether a signed-in account may see an area. The API enforces this too. */
export function accessFor(me: AuthMe, area: Area, assuranceLevel: string | null): Access {
  if (me.appUser === null) {
    return { kind: "go", path: "/business-onboarding" };
  }
  const { role } = me.appUser;
  if (area === "business") {
    if (role === "BUSINESS") {
      return { kind: "allow" };
    }
  } else if (isStaffRole(role)) {
    return assuranceLevel === "aal2" ? { kind: "allow" } : { kind: "go", path: "/sign-in" };
  }
  const home = role === "WORKER" ? "/work" : role === "BUSINESS" ? "/business" : "/ops";
  const owner = area === "business" ? "business accounts" : "Workforce staff";
  return {
    kind: "deny",
    home,
    message: `This area is for ${owner}. You're signed in with a ${role.toLowerCase()} account.`,
  };
}
