"use client";

import { useState } from "react";
import { Button } from "@workforce/ui";
import { getSupabaseClient } from "@/lib/supabase-client";
import { ApiError, apiFetch, isStaffRole, type AuthMe } from "@/lib/api";

type Stage = "email" | "code" | "mfa-enroll" | "mfa-challenge";

const STAFF_PATH = "/ops";

function problemMessage(caught: unknown, fallback: string): string {
  if (caught instanceof ApiError) {
    return caught.problem.detail ?? caught.problem.title;
  }
  return caught instanceof Error ? caught.message : fallback;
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

  async function routeByRole(me: AuthMe): Promise<void> {
    const supabase = getSupabaseClient();
    const assurance = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const staffNeedsMfa =
      me.appUser !== null &&
      isStaffRole(me.appUser.role) &&
      (assurance.data?.currentLevel ?? "aal1") !== "aal2";

    if (staffNeedsMfa) {
      const { data: factorData } = await supabase.auth.mfa.listFactors();
      const totpFactor = factorData?.totp.at(0);
      if (totpFactor === undefined) {
        setStage("mfa-enroll");
        return;
      }
      setPendingFactorId(totpFactor.id);
      setStage("mfa-challenge");
      return;
    }

    if (me.appUser === null) {
      // Signed in, no profile yet: businesses onboard here; workers use the
      // /work app (multi-zone link on the landing page).
      window.location.assign("/business-onboarding");
      return;
    }
    if (isStaffRole(me.appUser.role)) {
      window.location.assign(STAFF_PATH);
      return;
    }
    window.location.assign("/business-onboarding");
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
      setMessage("Scan the code (or type the secret) in your authenticator app, then enter the 6-digit code.");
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
      // Session is now aal2 — staff routes are open.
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

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <h1 className="text-2xl font-bold">Sign in</h1>
      <p className="mt-1 text-ink-muted">
        {stage === "mfa-enroll" || stage === "mfa-challenge"
          ? "Two-factor authentication for staff accounts."
          : "For businesses and operations staff."}
      </p>

      <form
        className="mt-8 flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        {stage === "email" || stage === "code" ? (
          <>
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
          </>
        ) : null}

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

        {stage === "mfa-enroll" ? (
          <div className="flex flex-col items-start gap-3">
            {qrDataUrl !== null ? (
              <img src={qrDataUrl} alt="TOTP QR code" className="h-48 w-48 rounded-lg bg-white p-2" />
            ) : null}
            {secret !== null ? (
              <p className="break-all rounded-lg bg-white p-2 text-xs">
                Secret: <code>{secret}</code>
              </p>
            ) : null}
          </div>
        ) : null}

        {stage === "mfa-enroll" || stage === "mfa-challenge" ? (
          <>
            <label className="text-sm font-medium" htmlFor="mfa-code">
              Authenticator code
            </label>
            <input
              id="mfa-code"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              required
              className="h-11 rounded-lg border border-brand/20 bg-white px-3 text-base tracking-widest"
              value={mfaCode}
              onChange={(event) => setMfaCode(event.target.value)}
            />
          </>
        ) : null}

        <Button type="submit" disabled={busy}>
          {stage === "email"
            ? "Email me a code"
            : stage === "code"
              ? "Verify and continue"
              : stage === "mfa-enroll"
                ? "I've added the authenticator"
                : "Verify and open console"}
        </Button>
      </form>

      {stage === "email" || stage === "code" ? (
        <>
          <div className="my-4 flex items-center gap-3 text-xs text-ink-muted">
            <span className="h-px flex-1 bg-brand/10" />
            or
            <span className="h-px flex-1 bg-brand/10" />
          </div>
          <Button variant="outline" onClick={() => void signInWithGoogle()} disabled={busy}>
            Continue with Google
          </Button>
        </>
      ) : null}

      {message !== null ? <p className="mt-4 text-sm text-brand">{message}</p> : null}
      {error !== null ? (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </main>
  );
}
