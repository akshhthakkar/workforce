"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type Money = {
  payableRupees: number;
  payouts: Array<{
    payoutId: number;
    amountRupees: number;
    status: string;
    createdAt: string;
  }>;
};

/** Money tab: earnings accrued and payouts sent (ADR 0008 — states separate). */
export default function MoneyPage() {
  const [money, setMoney] = useState<Money | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Money>("/money")
      .then(setMoney)
      .catch((caught: unknown) => {
        const message = caught instanceof Error ? caught.message : "could not load your money";
        setError(message);
        setMoney(null);
      });
  }, []);

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md px-4 pb-24 pt-6">
      <h1 className="text-2xl font-bold">Money</h1>

      {error !== null ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {money === null ? (
        error === null ? <p className="mt-8 text-sm text-ink-muted">Loading…</p> : null
      ) : (
        <div className="mt-6">
          <div className="rounded-xl border border-brand/15 bg-white p-4">
            <p className="text-sm text-ink-muted">Earned, awaiting payout</p>
            <p className="mt-1 text-3xl font-bold text-brand">₹{money.payableRupees.toLocaleString("en-IN")}</p>
            <p className="mt-2 text-xs text-ink-muted">
              Payouts are sent after your supervisor confirms attendance — usually within 24 hours.
            </p>
          </div>

          <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-ink-muted">Payouts</h2>
          {money.payouts.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">No payouts yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {money.payouts.map((payout) => (
                <li
                  key={payout.payoutId}
                  className="flex items-center justify-between rounded-xl border border-brand/15 bg-white p-4 text-sm"
                >
                  <div>
                    <p className="font-semibold">₹{payout.amountRupees.toLocaleString("en-IN")}</p>
                    <p className="text-ink-muted">
                      {new Date(payout.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}{" "}
                      · {payout.status}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      payout.status === "SENT" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {payout.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 mx-auto flex w-full max-w-md justify-around border-t border-brand/10 bg-white py-3"
      >
        <a href="/work/jobs" className="text-sm text-ink-muted">
          Jobs
        </a>
        <a href="/work/shifts" className="text-sm text-ink-muted">
          My shifts
        </a>
        <a href="/work/money" className="text-sm font-medium text-brand">
          Money
        </a>
      </nav>
    </main>
  );
}
