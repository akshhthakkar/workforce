"use client";

import { useEffect, useState } from "react";
import { Alert, Badge, Button, Card, CardContent, FormField, Input } from "@workforce/ui";
import { AuthFrame } from "@/components/auth-frame";
import { getSupabaseClient } from "@/lib/supabase-client";
import { ApiError, apiFetch, type AuthMe } from "@/lib/api";

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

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

  useEffect(() => {
    getSupabaseClient()
      .auth.getSession()
      .then(({ data }) => {
        if (data.session !== null) {
          window.location.replace("/work/account");
        }
      })
      .catch(() => undefined);
  }, []);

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
    <AuthFrame>
      <div className="mb-6 flex items-center justify-between lg:hidden">
        <a href="/work" className="inline-flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white shadow-xs">
            W
          </span>
          <span className="text-lg font-bold tracking-tight text-ink">Workforce Jobs</span>
        </a>
        <Badge variant="neutral">Worker App</Badge>
      </div>

      <Card>
        <CardContent className="p-6 sm:p-7">
          <p className="text-xs font-semibold text-brand">
            {stage === "email" ? "Step 1 of 2" : "Step 2 of 2"}
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-ink">
            {stage === "email" ? "Sign in to work" : "Enter your 6-digit code"}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {stage === "email"
              ? "Book flexible shifts in Ahmedabad and get paid within 24 hours."
              : `We sent a code to ${email}.`}
          </p>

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
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="code" className="text-xs font-medium text-ink">
                    6-digit code
                  </label>
                  <button
                    type="button"
                    className="text-xs font-medium text-brand hover:underline"
                    onClick={() => {
                      setStage("email");
                      setCode("");
                      setMessage(null);
                      setError(null);
                    }}
                  >
                    Change email
                  </button>
                </div>
                <Input
                  id="code"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  required
                  placeholder="000000"
                  className="text-center font-mono text-base tracking-[0.35em]"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                />
              </div>
            ) : null}

            <Button type="submit" variant="action" size="lg" className="w-full" disabled={busy}>
              {stage === "email" ? "Email me a 6-digit code" : "Verify and continue"}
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
            <GoogleIcon />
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

      <p className="mt-5 text-center text-xs text-ink-muted">
        Hiring staff instead?{" "}
        <a href="/sign-in" className="font-medium text-brand hover:underline">
          Business sign in
        </a>
      </p>
    </AuthFrame>
  );
}
