"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Alert, Button, buttonVariants } from "@workforce/ui";
import { apiFetch, type AuthMe } from "@/lib/api";
import { accessFor, type Access, type Area } from "@/lib/auth-flow";
import { getSupabaseClient } from "@/lib/supabase-client";

type State = Access | { kind: "checking" } | { kind: "error"; message: string };

/**
 * Shows an area only to the accounts it belongs to. A failed check offers a
 * retry; it never signs anyone out.
 */
export function RequireArea({ area, children }: { area: Area; children: ReactNode }) {
  const [state, setState] = useState<State>({ kind: "checking" });

  const check = useCallback(async () => {
    setState({ kind: "checking" });
    try {
      const supabase = getSupabaseClient();
      const { data } = await supabase.auth.getSession();
      if (data.session === null) {
        window.location.replace("/sign-in");
        return;
      }
      const me = await apiFetch<AuthMe>("/auth/me");
      const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      const access = accessFor(me, area, assurance.data?.currentLevel ?? null);
      if (access.kind === "go") {
        window.location.replace(access.path);
        return;
      }
      setState(access);
    } catch (caught) {
      setState({ kind: "error", message: caught instanceof Error ? caught.message : "something went wrong" });
    }
  }, [area]);

  useEffect(() => {
    void check();
  }, [check]);

  async function switchAccount(): Promise<void> {
    await getSupabaseClient().auth.signOut({ scope: "local" });
    window.location.assign("/sign-in");
  }

  if (state.kind === "allow") {
    return <>{children}</>;
  }
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-4">
      {state.kind === "deny" ? (
        <>
          <Alert variant="warning">{state.message}</Alert>
          <a href={state.home} className={buttonVariants({ size: "lg" })}>
            Go to your own page
          </a>
          <Button variant="outline" onClick={() => void switchAccount()}>
            Sign in with a different account
          </Button>
        </>
      ) : state.kind === "error" ? (
        <>
          <Alert variant="danger">We couldn&apos;t check your account: {state.message}</Alert>
          <Button size="lg" onClick={() => void check()}>
            Try again
          </Button>
        </>
      ) : (
        <p role="status" className="text-center text-ink-muted">
          Checking your account…
        </p>
      )}
    </main>
  );
}
