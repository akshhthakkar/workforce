"use client";

import { useEffect, useState } from "react";
import { Alert, EmptyState } from "@workforce/ui";
import { SlipSkeletons, rupees } from "@/components/duty-slip";
import { WorkerBottomNav, WorkerHeader } from "@/components/worker-nav";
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
    <div className="min-h-dvh bg-surface pb-24 md:pb-12">
      <WorkerHeader title="Money" />

      <main className="mx-auto w-full max-w-md space-y-6 px-4 pt-5 md:max-w-5xl md:px-6 md:pt-8">
        {error !== null ? <Alert variant="danger">{error}</Alert> : null}

        {money === null ? (
          error === null ? <SlipSkeletons count={2} /> : null
        ) : (
          <div className="space-y-6 md:grid md:grid-cols-2 md:items-start md:gap-8 md:space-y-0">
            <section className="rounded-2xl bg-brand p-5 text-white">
              <h2 className="text-sm text-white/80">Earned and waiting to be paid</h2>
              <p className="mt-1 text-5xl font-bold tabular-nums">{rupees(money.payableRupees)}</p>
              <p className="mt-4 border-t border-dashed border-white/25 pt-3 text-sm text-white/80">
                A shift counts here once your supervisor approves your attendance.
              </p>
            </section>

            <section>
              <h2 className="font-semibold text-ink">Paid to you</h2>
              {money.payouts.length === 0 ? (
                <div className="mt-3">
                  <EmptyState title="Nothing paid yet" description="Your payments are listed here with their dates." />
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-stroke rounded-2xl border border-stroke bg-card">
                  {money.payouts.map((payout) => (
                    <li key={payout.payoutId} className="flex items-center justify-between px-4 py-3.5">
                      <p className="text-sm text-ink-muted">
                        {new Date(payout.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long" })}
                      </p>
                      <div className="text-right">
                        <p className="font-bold tabular-nums text-ink">{rupees(payout.amountRupees)}</p>
                        <p className={`text-xs ${payout.status === "SENT" ? "text-success" : "text-warning"}`}>
                          {payout.status === "SENT" ? "Sent" : "Processing"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </main>

      <WorkerBottomNav active="money" />
    </div>
  );
}
