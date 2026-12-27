"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type Invoice = {
  invoiceId: number;
  status: string;
  payRupees: number;
  feeRupees: number;
  taxRupees: number;
  createdAt: string;
};

/** Business Bills: itemised invoices — pay, fee and tax shown separately. */
export default function BillsPage() {
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ items: Invoice[] }>("/billing/invoices")
      .then((page) => setInvoices(page.items))
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : "could not load your bills");
        setInvoices([]);
      });
  }, []);

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Bills</h1>
        <a href="/business" className="text-sm text-ink-muted">
          ← Back
        </a>
      </div>
      <p className="mt-1 text-sm text-ink-muted">
        Pay and service fee shown separately, per the plan.
      </p>

      {error !== null ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {invoices === null ? (
        <p className="mt-8 text-sm text-ink-muted">Loading…</p>
      ) : invoices.length === 0 ? (
        <p className="mt-8 text-sm text-ink-muted">No bills yet.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {invoices.map((invoice) => (
            <li key={invoice.invoiceId} className="rounded-xl border border-brand/15 bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-semibold">Invoice #{invoice.invoiceId}</p>
                  <p className="text-sm text-ink-muted">
                    {new Date(invoice.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    invoice.status === "PAID"
                      ? "bg-green-100 text-green-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {invoice.status}
                </span>
              </div>
              <div className="mt-3 flex gap-4 text-sm">
                <span>
                  Pay <span className="font-semibold">₹{invoice.payRupees.toLocaleString("en-IN")}</span>
                </span>
                <span className="text-ink-muted">
                  Fee <span className="font-medium">₹{invoice.feeRupees.toLocaleString("en-IN")}</span>
                </span>
                <span className="text-ink-muted">
                  Tax <span className="font-medium">₹{invoice.taxRupees.toLocaleString("en-IN")}</span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
