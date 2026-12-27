"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, apiFetch } from "@/lib/api";

type BusinessItem = {
  userId: number;
  email: string | null;
  companyName: string;
  contactName: string;
  phone: string;
  createdAt: string;
};

/** Staff console: businesses signed up during the pilot. */
export default function OpsBusinessesPage() {
  const [items, setItems] = useState<BusinessItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const result = await apiFetch<{ items: BusinessItem[] }>("/ops/businesses");
      setItems(result.items);
    } catch (caught) {
      if (caught instanceof ApiError && caught.problem.code === "MFA_REQUIRED") {
        window.location.assign("/sign-in");
        return;
      }
      setError(caught instanceof Error ? caught.message : "could not load businesses");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <h1 className="text-xl font-bold">Businesses</h1>
      <p className="mt-1 text-sm text-ink-muted">Companies that signed up during the pilot.</p>

      {error !== null ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {items === null ? (
        <p className="mt-8 text-sm text-ink-muted">Loading…</p>
      ) : items.length === 0 ? (
        <p className="mt-8 text-sm text-ink-muted">No businesses yet.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-2">
          {items.map((business) => (
            <li key={business.userId} className="rounded-xl border border-brand/15 bg-white p-4">
              <p className="font-semibold">{business.companyName}</p>
              <p className="text-sm text-ink-muted">
                {business.contactName} ·{" "}
                <a className="text-brand underline" href={`tel:${business.phone}`}>
                  {business.phone}
                </a>
                {business.email !== null ? ` · ${business.email}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
