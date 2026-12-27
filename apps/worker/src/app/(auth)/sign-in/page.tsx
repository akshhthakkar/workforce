"use client";

import { useState } from "react";
import { Button } from "@workforce/ui";
import { getSupabaseClient } from "@/lib/supabase-client";
import { ApiError, apiFetch, type AuthMe } from "@/lib/api";

/**
 * Stage 1 sign-in (ADR 0002): email OTP and Google. No SMS. Staff accounts
 * additionally complete TOTP in the Supabase flow (aal2) before ops access.
 */
export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"email" | "code">("email");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function requestCode(): Promise<void> {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const { error: otpError } = await getSupabaseClient().auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true },
      });
      if (otpError !== null) {
        throw otpError;
      }
      setMessage("Check your email for the 6-digit code.");
      setStage("code");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "could not send the code");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      const { error: verifyError } = await getSupabaseClient().auth.verifyOtp({
        email,
        token: code,
        type: "email",
      });
      if (verifyError !== null) {
        throw verifyError;
      }
      // Where to next: complete signup, or home for returning users.
      const me = await apiFetch<AuthMe>("/auth/me");
      window.location.assign(me.appUser === null ? "/work/onboarding" : "/work");
    } catch (caught) {
      if (caught instanceof ApiError && caught.problem.code === "SUPABASE_NOT_CONFIGURED") {
        setError("The API is missing its Supabase configuration (SUPABASE_URL / SUPABASE_ANON_KEY).");
      } else {
        setError(caught instanceof Error ? caught.message : "could not verify the code");
      }
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      const { error: oauthError } = await getSupabaseClient().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/work` },
      });
      if (oauthError !== null) {
        throw oauthError;
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Google sign-in is not available");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4">
      <h1 className="text-2xl font-bold">Sign in</h1>
      <p className="mt-1 text-ink-muted">Get job alerts and book shifts near you.</p>

      <form
        className="mt-8 flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void (stage === "email" ? requestCode() : verifyCode());
        }}
      >
        <label className="text-sm font-medium" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          className="h-11 rounded-lg border border-brand/20 bg-white px-3 text-base"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={stage === "code"}
        />

        {stage === "code" ? (
          <>
            <label className="text-sm font-medium" htmlFor="code">
              6-digit code
            </label>
            <input
              id="code"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              required
              className="h-11 rounded-lg border border-brand/20 bg-white px-3 text-base tracking-widest"
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          </>
        ) : null}

        <Button type="submit" disabled={busy}>
          {stage === "email" ? "Email me a code" : "Verify and continue"}
        </Button>
      </form>

      <div className="my-4 flex items-center gap-3 text-xs text-ink-muted">
        <span className="h-px flex-1 bg-brand/10" />
        or
        <span className="h-px flex-1 bg-brand/10" />
      </div>
      <Button variant="outline" onClick={() => void signInWithGoogle()} disabled={busy}>
        Continue with Google
      </Button>

      {message !== null ? <p className="mt-4 text-sm text-brand">{message}</p> : null}
      {error !== null ? (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </main>
  );
}
