"use client";

import { useState } from "react";
import { Button } from "@workforce/ui";
import { ApiError, apiFetch, type AuthMe } from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";

const LANGUAGES = [
  { code: "gu", label: "ગુજરાતી" },
  { code: "hi", label: "हिन्दी" },
  { code: "en", label: "English" },
] as const;

/**
 * Minimal Stage 1 signup (plan v2 / ADR 0002): name, phone (staff verify by
 * calling), area, languages and the 18+ confirmation. No bank details until
 * payouts; no documents until verification.
 */
export default function OnboardingPage() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("");
  const [languages, setLanguages] = useState<string[]>(["gu"]);
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleLanguage(code: string): void {
    setLanguages((current) =>
      current.includes(code) ? current.filter((item) => item !== code) : [...current, code],
    );
  }

  async function submit(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      // A Google user may land here without an email session of record; make
      // sure a session exists before calling the API.
      const session = await getSupabaseClient().auth.getSession();
      if (session.data.session === null) {
        window.location.assign("/work/sign-in");
        return;
      }

      await apiFetch<AuthMe>("/workers/me", {
        method: "POST",
        body: { fullName, phone, area, languages, adultConfirmed },
      });
      window.location.assign("/work");
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (caught.problem.code === "ROLE_CONFLICT") {
          setError("This account is already registered as a business. Use a different email.");
        } else if (caught.problem.errors !== undefined) {
          setError(caught.problem.errors.map((issue) => issue.issue).join("; "));
        } else {
          setError(caught.problem.detail ?? caught.problem.title);
        }
      } else {
        setError(caught instanceof Error ? caught.message : "could not save your profile");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <h1 className="text-2xl font-bold">Create your work profile</h1>
      <p className="mt-1 text-ink-muted">
        Only what is needed to book your first shift. Our team will call to verify your phone.
      </p>

      <form
        className="mt-8 flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div>
          <label className="text-sm font-medium" htmlFor="fullName">
            Full name
          </label>
          <input
            id="fullName"
            required
            minLength={2}
            className="mt-1 h-11 w-full rounded-lg border border-brand/20 bg-white px-3 text-base"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
          />
        </div>

        <div>
          <label className="text-sm font-medium" htmlFor="phone">
            Phone number
          </label>
          <input
            id="phone"
            required
            inputMode="tel"
            placeholder="+91 99999 99999"
            className="mt-1 h-11 w-full rounded-lg border border-brand/20 bg-white px-3 text-base"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        </div>

        <div>
          <label className="text-sm font-medium" htmlFor="area">
            Your area
          </label>
          <input
            id="area"
            required
            placeholder="Maninagar, Ahmedabad"
            className="mt-1 h-11 w-full rounded-lg border border-brand/20 bg-white px-3 text-base"
            value={area}
            onChange={(event) => setArea(event.target.value)}
          />
        </div>

        <fieldset>
          <legend className="text-sm font-medium">Languages you speak</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {LANGUAGES.map((language) => (
              <label
                key={language.code}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-brand/20 bg-white px-3 py-2 text-sm"
              >
                <input
                  type="checkbox"
                  checked={languages.includes(language.code)}
                  onChange={() => toggleLanguage(language.code)}
                  className="h-4 w-4 accent-[#1E2A78]"
                />
                {language.label}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="flex cursor-pointer items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={adultConfirmed}
            onChange={(event) => setAdultConfirmed(event.target.checked)}
            className="mt-1 h-4 w-4 accent-[#1E2A78]"
            required
          />
          I confirm I am 18 years or older.
        </label>

        <Button type="submit" variant="action" disabled={busy}>
          {busy ? "Saving…" : "Start finding work"}
        </Button>
      </form>

      {error !== null ? (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </main>
  );
}
