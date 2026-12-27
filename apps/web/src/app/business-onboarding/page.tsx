"use client";

import { useState } from "react";
import { Alert, Badge, Button, Card, CardContent, FormField, Input } from "@workforce/ui";
import { ApiError, apiFetch, type AuthMe } from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";

/**
 * Stage 1 business signup (ADR 0002): company, contact and phone.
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
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-12">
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
          <Badge variant="action">Business Onboarding</Badge>
          <h2 className="text-3xl font-bold leading-tight tracking-tight">
            Set up your company profile in under a minute.
          </h2>
          <p className="text-sm leading-relaxed text-white/80">
            No GSTIN or document uploads needed right now. Our Ahmedabad team reviews your
            account before your first shift goes live.
          </p>
        </div>

        <p className="text-xs text-white/50">Workforce · Ahmedabad Pilot</p>
      </aside>

      <main className="flex flex-col justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <a href="/" className="inline-flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-xs font-bold text-white">
                W
              </span>
              <span className="text-base font-bold text-ink">Workforce</span>
            </a>
          </div>

          <Card>
            <CardContent className="p-6 sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                Create business account
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">
                Tell us about your business
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                Post shifts, review verified applicants, or request managed staffing.
              </p>

              <form
                className="mt-6 flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void submit();
                }}
              >
                <FormField label="Company or venue name" htmlFor="company">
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

                <FormField
                  label="Phone number"
                  htmlFor="phone"
                  hint="Used by our ops team for quick listing verification."
                >
                  <Input
                    id="phone"
                    required
                    inputMode="tel"
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                  />
                </FormField>

                <Button
                  type="submit"
                  variant="action"
                  size="lg"
                  className="mt-2 w-full"
                  disabled={busy}
                >
                  {busy ? "Creating account…" : "Create business account"}
                </Button>
              </form>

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
