"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Alert, Button, buttonVariants } from "@workforce/ui";
import { apiFetch, type AuthMe } from "@/lib/api";
import { workerAccessFor } from "@/lib/auth-flow";
import { getSupabaseClient } from "@/lib/supabase-client";

type State = { kind: "checking" } | { kind: "allow" } | { kind: "deny" } | { kind: "error"; message: string };

/** Worker-only pages: checked before they render, and never a silent sign-out. */
export function RequireWorker({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ kind: "checking" });

  const check = useCallback(async () => {
    setState({ kind: "checking" });
    try {
      const { data } = await getSupabaseClient().auth.getSession();
      if (data.session === null) {
        window.location.replace("/work/sign-in");
        return;
      }
      const access = workerAccessFor(await apiFetch<AuthMe>("/auth/me"));
      if (access.kind === "go") {
        window.location.replace(access.path);
        return;
      }
      setState(access);
    } catch (caught) {
      setState({ kind: "error", message: caught instanceof Error ? caught.message : "something went wrong" });
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  if (state.kind === "allow") {
    return <>{children}</>;
  }
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-4">
      {state.kind === "deny" ? (
        <>
          <Alert variant="warning">This page is for worker accounts.</Alert>
          <a href="/work/account" className={buttonVariants({ size: "lg" })}>
            See your account
          </a>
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
