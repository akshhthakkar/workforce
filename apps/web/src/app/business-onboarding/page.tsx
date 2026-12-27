"use client";

import { useState } from "react";
import { Alert, Button, Card, CardContent, FormField, Input } from "@workforce/ui";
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
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-12">
      <div className="mb-6 flex items-center gap-2.5">
        <a href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white shadow-xs">
            W
          </span>
          <span className="text-lg font-bold tracking-tight text-ink">Workforce</span>
        </a>
      </div>

      <Card>
        <CardContent className="p-6 sm:p-7">
          <h1 className="text-xl font-bold tracking-tight text-ink">Set up your business</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Post shifts and find verified people. Our team verifies businesses before listings go
            live.
          </p>

          <form
            className="mt-6 flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <FormField label="Company name" htmlFor="company">
              <Input
                id="company"
                required
                minLength={2}
                placeholder="e.g. Rajwadu Events"
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
              />
            </FormField>

            <FormField label="Contact person" htmlFor="contact">
              <Input
                id="contact"
                required
                minLength={2}
                placeholder="Full name"
                value={contactName}
                onChange={(event) => setContactName(event.target.value)}
              />
            </FormField>

            <FormField label="Phone number" htmlFor="phone">
              <Input
                id="phone"
                required
                inputMode="tel"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </FormField>

            <Button type="submit" variant="action" size="lg" className="mt-1 w-full" disabled={busy}>
              {busy ? "Saving…" : "Create business account"}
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
