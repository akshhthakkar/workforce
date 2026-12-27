"use client";

import { useState } from "react";
import { Button } from "@workforce/ui";
import { ApiError, apiFetch, type AuthMe } from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";

/**
 * Stage 1 business signup (ADR 0002): company, contact and phone. GSTIN and
 * documents arrive with verification in later stages.
 */
export default function BusinessOnboardingPage() {
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      const session = await getSupabaseClient().auth.getSession();
      if (session.data.session === null) {
        window.location.assign("/sign-in");
        return;
      }

      await apiFetch<AuthMe>("/businesses/me", {
        method: "POST",
        body: { companyName, contactName, phone },
      });
      window.location.assign("/business");
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (caught.problem.code === "ROLE_CONFLICT") {
          setError("This account is already registered as a worker. Use a different email.");
        } else {
          setError(caught.problem.detail ?? caught.problem.title);
        }
      } else {
        setError(caught instanceof Error ? caught.message : "could not save your business");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <h1 className="text-2xl font-bold">Set up your business</h1>
      <p className="mt-1 text-ink-muted">
        Post shifts and find verified people. Our team verifies businesses before listings go live.
      </p>

      <form
        className="mt-8 flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div>
          <label className="text-sm font-medium" htmlFor="company">
            Company name
          </label>
          <input
            id="company"
            required
            minLength={2}
            className="mt-1 h-11 w-full rounded-lg border border-brand/20 bg-white px-3 text-base"
            value={companyName}
            onChange={(event) => setCompanyName(event.target.value)}
          />
        </div>

        <div>
          <label className="text-sm font-medium" htmlFor="contact">
            Contact person
          </label>
          <input
            id="contact"
            required
            minLength={2}
            className="mt-1 h-11 w-full rounded-lg border border-brand/20 bg-white px-3 text-base"
            value={contactName}
            onChange={(event) => setContactName(event.target.value)}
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
            className="mt-1 h-11 w-full rounded-lg border border-brand/20 bg-white px-3 text-base"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        </div>

        <Button type="submit" variant="action" disabled={busy}>
          {busy ? "Saving…" : "Create business account"}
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
