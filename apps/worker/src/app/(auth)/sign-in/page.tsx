"use client";

import { useState } from "react";
import { Alert, Button, Card, CardContent, FormField, Input } from "@workforce/ui";
import { getSupabaseClient } from "@/lib/supabase-client";
import { ApiError, apiFetch, type AuthMe } from "@/lib/api";

/**
 * Stage 1 sign-in (ADR 0002): email OTP and Google. No SMS.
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
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center gap-2.5">
        <a href="/work" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white shadow-xs">
            W
          </span>
          <span className="text-lg font-bold tracking-tight text-ink">Workforce Jobs</span>
        </a>
      </div>

      <Card>
        <CardContent className="p-6">
          <h1 className="text-xl font-bold tracking-tight text-ink">Sign in</h1>
          <p className="mt-1 text-sm text-ink-muted">Get job alerts and book shifts near you.</p>

          <form
            className="mt-6 flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void (stage === "email" ? requestCode() : verifyCode());
            }}
          >
            <FormField label="Email" htmlFor="email">
              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={stage === "code"}
              />
            </FormField>

            {stage === "code" ? (
              <FormField label="6-digit code" htmlFor="code">
                <Input
                  id="code"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  required
                  placeholder="000000"
                  className="tracking-widest"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                />
              </FormField>
            ) : null}

            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {stage === "email" ? "Email me a code" : "Verify and continue"}
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-ink-muted">
            <span className="h-px flex-1 bg-stroke" />
            or
            <span className="h-px flex-1 bg-stroke" />
          </div>
          <Button
            variant="outline"
            size="lg"
            className="w-full"
            onClick={() => void signInWithGoogle()}
            disabled={busy}
          >
            Continue with Google
          </Button>

          {message !== null ? (
            <Alert variant="info" className="mt-4">
              {message}
            </Alert>
          ) : null}
          {error !== null ? (
            <Alert variant="danger" className="mt-4">
              {error}
            </Alert>
          ) : null}
        </CardContent>
      </Card>
    </main>
  );
}
