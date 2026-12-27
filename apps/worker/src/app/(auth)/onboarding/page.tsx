"use client";

import { useState } from "react";
import { Alert, Badge, Button, Card, CardContent, FormField, Input } from "@workforce/ui";
import { ApiError, apiFetch, type AuthMe } from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";

const LANGUAGES = [
  { code: "gu", label: "ગુજરાતી" },
  { code: "hi", label: "हिन्दी" },
  { code: "en", label: "English" },
] as const;

/**
 * Minimal Stage 1 signup (plan v2 / ADR 0002): name, phone (staff verify by
 * calling), area, languages and the 18+ confirmation.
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
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center bg-surface px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <a href="/work" className="inline-flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white shadow-xs">
            W
          </span>
          <span className="text-lg font-bold tracking-tight text-ink">Workforce Jobs</span>
        </a>
        <Badge variant="action">1-Min Setup</Badge>
      </div>

      <Card>
        <CardContent className="p-6 sm:p-7">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            Worker Profile
          </p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-ink">
            Create your work profile
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            No documents needed to start. Our team will call your number to verify.
          </p>

          <form
            className="mt-6 flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <FormField label="Full name" htmlFor="fullName">
              <Input
                id="fullName"
                required
                minLength={2}
                placeholder="Your full name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
              />
            </FormField>

            <FormField
              label="Phone number"
              htmlFor="phone"
              hint="Our Ahmedabad ops team calls once to verify."
            >
              <Input
                id="phone"
                required
                inputMode="tel"
                placeholder="+91 99999 99999"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </FormField>

            <FormField label="Your area" htmlFor="area">
              <Input
                id="area"
                required
                placeholder="Maninagar, Ahmedabad"
                value={area}
                onChange={(event) => setArea(event.target.value)}
              />
            </FormField>

            <fieldset className="space-y-2">
              <legend className="text-xs font-medium text-ink">Languages you speak</legend>
              <div className="flex flex-wrap gap-2">
                {LANGUAGES.map((language) => {
                  const selected = languages.includes(language.code);
                  return (
                    <label
                      key={language.code}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors ${
                        selected
                          ? "border-brand bg-brand-soft text-brand"
                          : "border-stroke bg-card text-ink-muted hover:text-ink"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => toggleLanguage(language.code)}
                        className="h-4 w-4 accent-[#1E2A78]"
                      />
                      {language.label}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-stroke bg-surface/70 p-3.5 text-sm text-ink">
              <input
                type="checkbox"
                checked={adultConfirmed}
                onChange={(event) => setAdultConfirmed(event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#1E2A78]"
                required
              />
              <span>I confirm I am 18 years or older.</span>
            </label>

            <Button type="submit" variant="action" size="lg" className="w-full" disabled={busy}>
              {busy ? "Saving profile…" : "Start finding work"}
            </Button>
          </form>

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
