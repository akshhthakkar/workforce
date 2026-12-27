"use client";

import { useEffect, useState } from "react";
import { Alert, Button, buttonVariants } from "@workforce/ui";
import { SlipSkeletons } from "@/components/duty-slip";
import { WorkerBottomNav, WorkerHeader } from "@/components/worker-nav";
import { apiFetch, type AuthMe } from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";

/** Who is signed in, where they can go, and the only sign-out in the app. */
export default function AccountPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [me, setMe] = useState<AuthMe | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load(): Promise<void> {
      const { data } = await getSupabaseClient().auth.getSession();
      if (data.session === null) {
        window.location.replace("/work/sign-in");
        return;
      }
      setEmail(data.session.user.email ?? "your account");
      setMe(await apiFetch<AuthMe>("/auth/me"));
    }
    load().catch((caught: unknown) =>
      setError(caught instanceof Error ? caught.message : "could not load your account"),
    );
  }, []);

  async function signOut(): Promise<void> {
    await getSupabaseClient().auth.signOut({ scope: "local" });
    window.location.assign("/work");
  }

  const role = me?.appUser?.role;

  return (
    <div className="min-h-dvh bg-surface pb-24 md:pb-12">
      <WorkerHeader title="Account" />

      <main className="mx-auto w-full max-w-md space-y-4 px-4 pt-6">
        {error !== null ? <Alert variant="danger">{error}</Alert> : null}

        {email === null ? (
          error === null ? <SlipSkeletons count={1} /> : null
        ) : (
          <>
            <section className="rounded-2xl border border-stroke bg-card p-5">
              <h1 className="text-sm text-ink-muted">Signed in as</h1>
              <p className="mt-1 break-all text-lg font-bold text-ink">{email}</p>
            </section>

            {me !== null && me.appUser === null ? (
              <a href="/work/onboarding" className={buttonVariants({ variant: "action", size: "lg", className: "w-full" })}>
                Finish your profile
              </a>
            ) : null}
            {role === "WORKER" ? (
              <a href="/work/shifts" className={buttonVariants({ variant: "primary", size: "lg", className: "w-full" })}>
                My shifts
              </a>
            ) : null}
            {role === "BUSINESS" ? (
              <a href="/business" className={buttonVariants({ variant: "primary", size: "lg", className: "w-full" })}>
                Go to your business dashboard
              </a>
            ) : null}

            <Button variant="outline" size="lg" className="w-full" onClick={() => void signOut()}>
              Sign out
            </Button>
          </>
        )}
      </main>

      <WorkerBottomNav />
    </div>
  );
}
