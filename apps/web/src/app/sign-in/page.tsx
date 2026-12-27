"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Button, Card, CardContent, FormField, Input } from "@workforce/ui";
import { getSupabaseClient } from "@/lib/supabase-client";
import { ApiError, apiFetch, type AuthMe } from "@/lib/api";
import {
  destinationFor,
  loadAccount,
  readAuthReturn,
  resolveArrival,
  type Arrival,
  type ArrivalDeps,
} from "@/lib/auth-flow";

type Stage = "email" | "code" | "mfa-enroll" | "mfa-challenge";

const STAFF_PATH = "/ops";

const arrivalDeps: ArrivalDeps = {
  sessionEmail: async () => {
    const { data } = await getSupabaseClient().auth.getSession();
    return data.session === null ? null : (data.session.user.email ?? "your account");
  },
  fetchMe: () => apiFetch<AuthMe>("/auth/me"),
};

function problemMessage(caught: unknown, fallback: string): string {
  if (caught instanceof ApiError) {
    return caught.problem.detail ?? caught.problem.title;
  }
  return caught instanceof Error ? caught.message : fallback;
}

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
 * Stage 1 sign-in (ADR 0002): email OTP and Google for every role. Staff
 * roles must reach aal2 — the TOTP factor is enrolled on first use and
 * challenged after that — before the API's staff endpoints accept them.
 */
export default function SignInPage() {
  const [stage, setStage] = useState<Stage>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [pendingFactorId, setPendingFactorId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<
    { kind: "form" } | { kind: "signing-in" } | { kind: "continue"; email: string } | { kind: "retry"; error: string }
  >({ kind: "form" });

  /** True when two-factor is still needed; otherwise the browser is navigating away. */
  async function routeByRole(me: AuthMe): Promise<boolean> {
    const supabase = getSupabaseClient();
    const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const destination = destinationFor(me, assurance.data?.currentLevel ?? null);

    if (destination.kind === "go") {
      window.location.assign(destination.path);
      return false;
    }
    const { data: factorData } = await supabase.auth.mfa.listFactors();
    const totpFactor = factorData?.totp.at(0);
    if (totpFactor === undefined) {
      setStage("mfa-enroll");
      return true;
    }
    setPendingFactorId(totpFactor.id);
    setStage("mfa-challenge");
    return true;
  }

  /** Acts on what was found on arrival, or after "Continue" and "Try again". */
  async function show(arrival: Arrival): Promise<void> {
    if (arrival.kind === "form") {
      setError(arrival.error);
      setView({ kind: "form" });
    } else if (arrival.kind === "signed-in") {
      setView({ kind: "signing-in" });
      try {
        // Two-factor steps render in the form.
        if (await routeByRole(arrival.me)) {
          setView({ kind: "form" });
        }
      } catch (caught) {
        setView({ kind: "retry", error: problemMessage(caught, "could not finish signing in") });
      }
    } else {
      setView(arrival);
    }
  }

  const arrived = useRef(false);
  useEffect(() => {
    // Once only, also under Strict Mode's double effect.
    if (arrived.current) {
      return;
    }
    arrived.current = true;
    const returned = readAuthReturn(window.location.href);
    if (returned.kind === "google") {
      setView({ kind: "signing-in" });
    }
    void resolveArrival(returned, arrivalDeps).then(async (arrival) => {
      if (returned.kind !== "none") {
        // Keep tokens and error text out of the address bar and history.
        window.history.replaceState(null, "", window.location.pathname);
      }
      await show(arrival);
    });
    // show() only uses state setters, which are stable.
  }, []);

  async function continueSignedIn(): Promise<void> {
    setView({ kind: "signing-in" });
    await show(await loadAccount(arrivalDeps));
  }

  async function useAnotherAccount(): Promise<void> {
    await getSupabaseClient().auth.signOut({ scope: "local" });
    setError(null);
    setView({ kind: "form" });
  }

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
      setError(problemMessage(caught, "could not send the code"));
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
      await routeByRole(me);
    } catch (caught) {
      if (caught instanceof ApiError && caught.problem.code === "SUPABASE_NOT_CONFIGURED") {
        setError("The API is missing its Supabase configuration (SUPABASE_URL / SUPABASE_ANON_KEY).");
      } else {
        setError(problemMessage(caught, "could not verify the code"));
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
        options: { redirectTo: `${window.location.origin}/sign-in` },
      });
      if (oauthError !== null) {
        throw oauthError;
      }
    } catch (caught) {
      setError(problemMessage(caught, "Google sign-in is not available"));
      setBusy(false);
    }
  }

  async function enrollMfa(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "ops-console",
      });
      if (enrollError !== null || data === null) {
        throw enrollError ?? new Error("could not start TOTP enrollment");
      }
      setQrDataUrl(data.totp.qr_code ?? null);
      setSecret(data.totp.secret);
      setPendingFactorId(data.id);
      setMessage(
        "Scan the code (or type the secret) in your authenticator app, then enter the 6-digit code.",
      );
    } catch (caught) {
      setError(problemMessage(caught, "could not enroll two-factor"));
    } finally {
      setBusy(false);
    }
  }

  async function verifyMfa(): Promise<void> {
    if (pendingFactorId === null) {
      setError("no pending TOTP factor — start again");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId: pendingFactorId,
      });
      if (challengeError !== null || challenge === null) {
        throw challengeError ?? new Error("could not create the MFA challenge");
      }
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: pendingFactorId,
        challengeId: challenge.id,
        code: mfaCode,
      });
      if (verifyError !== null) {
        throw verifyError;
      }
      window.location.assign(STAFF_PATH);
    } catch (caught) {
      setError(problemMessage(caught, "could not verify the code"));
    } finally {
      setBusy(false);
    }
  }

  const submit = (): void => {
    if (stage === "email") void requestCode();
    else if (stage === "code") void verifyCode();
    else if (stage === "mfa-enroll") void enrollMfa();
    else if (stage === "mfa-challenge") void verifyMfa();
  };

  if (view.kind !== "form") {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
        <Card>
          <CardContent className="space-y-4 p-7">
            {view.kind === "signing-in" ? (
              <p role="status" className="text-center text-lg font-semibold text-ink">
                Signing you in…
              </p>
            ) : view.kind === "continue" ? (
              <>
                <h1 className="text-xl font-bold text-ink">You&apos;re already signed in</h1>
                <Button size="lg" className="w-full" onClick={() => void continueSignedIn()}>
                  Continue as {view.email}
                </Button>
                <Button variant="outline" className="w-full" onClick={() => void useAnotherAccount()}>
                  Use another account
                </Button>
              </>
            ) : (
              <>
                <Alert variant="danger">{view.error}</Alert>
                <Button size="lg" className="w-full" onClick={() => void continueSignedIn()}>
                  Try again
                </Button>
                <Button variant="outline" className="w-full" onClick={() => void useAnotherAccount()}>
                  Use another account
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <div className="min-h-dvh border-t-8 border-brand bg-surface lg:grid lg:grid-cols-12 lg:border-t-0">
      {/* Left brand panel */}
      <aside className="hidden flex-col justify-between bg-brand p-10 text-white lg:col-span-5 lg:flex">
        <div>
          <a href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-sm font-bold text-brand">
              W
            </span>
            <span className="text-lg font-bold tracking-tight">Workforce</span>
          </a>
        </div>

        <div className="max-w-sm space-y-5">
          <h2 className="text-3xl font-bold leading-tight tracking-tight">
            Reliable shift staff, verified and ready.
          </h2>
          <ul className="space-y-2.5 text-sm text-white/80">
            <li>Post shifts or request managed staffing in minutes</li>
            <li>Share 6-digit check-in codes on your live roster</li>
            <li>Itemized invoices with transparent worker pay & fee</li>
          </ul>
        </div>

        <p className="text-xs text-white/50">
          Looking for shifts?{" "}
          <a href="/work/sign-in" className="text-white underline underline-offset-4">
            Open Worker Sign-in
          </a>
        </p>
      </aside>

      {/* Right form panel */}
      <main className="flex flex-col justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <a href="/" className="inline-flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-xs font-bold text-white">
                W
              </span>
              <span className="text-base font-bold text-ink">Workforce</span>
            </a>
            <a href="/work/sign-in" className="text-xs font-medium text-brand hover:underline">
              Worker sign in →
            </a>
          </div>

          <Card>
            <CardContent className="p-6 sm:p-8">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-brand">
                  {stage === "email"
                    ? "Step 1 of 2"
                    : stage === "code"
                      ? "Step 2 of 2"
                      : "Staff Security"}
                </p>
                <a href="/" className="text-xs text-ink-muted hover:text-ink">
                  ← Home
                </a>
              </div>

              <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">
                {stage === "mfa-enroll" || stage === "mfa-challenge"
                  ? "Two-factor verification"
                  : stage === "code"
                    ? "Enter your login code"
                    : "Business sign in"}
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                {stage === "mfa-enroll" || stage === "mfa-challenge"
                  ? "Operations staff accounts require an authenticator code."
                  : stage === "code"
                    ? `We sent a 6-digit code to ${email}.`
                    : "For businesses hiring staff and operations managers."}
              </p>

              <form
                className="mt-6 flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  submit();
                }}
              >
                {stage === "email" || stage === "code" ? (
                  <FormField label="Work email" htmlFor="email">
                    <Input
                      id="email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@company.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      disabled={stage === "code"}
                    />
                  </FormField>
                ) : null}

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

                {stage === "mfa-enroll" ? (
                  <div className="flex flex-col items-start gap-3 rounded-xl border border-stroke bg-surface p-4">
                    {qrDataUrl !== null ? (
                      <img
                        src={qrDataUrl}
                        alt="TOTP QR code"
                        className="h-44 w-44 rounded-lg border border-stroke bg-white p-2"
                      />
                    ) : null}
                    {secret !== null ? (
                      <p className="break-all rounded-md bg-white px-2.5 py-1.5 text-xs text-ink-muted">
                        Secret: <code className="font-mono text-ink">{secret}</code>
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {stage === "mfa-enroll" || stage === "mfa-challenge" ? (
                  <FormField label="Authenticator code" htmlFor="mfa-code">
                    <Input
                      id="mfa-code"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      required
                      placeholder="000000"
                      className="text-center font-mono text-base tracking-[0.35em]"
                      value={mfaCode}
                      onChange={(event) => setMfaCode(event.target.value)}
                    />
                  </FormField>
                ) : null}

                <Button type="submit" size="lg" className="w-full" disabled={busy}>
                  {stage === "email"
                    ? "Email me a 6-digit code"
                    : stage === "code"
                      ? "Verify and continue"
                      : stage === "mfa-enroll"
                        ? "I've added the authenticator"
                        : "Verify and open console"}
                </Button>
              </form>

              {stage === "email" || stage === "code" ? (
                <>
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
                </>
              ) : null}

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
        </div>
      </main>
    </div>
  );
}
