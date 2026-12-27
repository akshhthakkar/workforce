"use client";

import { useEffect, useState } from "react";
import { Alert, Badge, Card, CardContent, EmptyState, StatCard } from "@workforce/ui";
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
    <div className="min-h-dvh bg-surface pb-24">
      <WorkerHeader title="Money" />

      <main className="mx-auto w-full max-w-md space-y-5 px-4 pt-5">
        {error !== null ? <Alert variant="danger">{error}</Alert> : null}

        {money === null ? (
          error === null ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-ink-muted">
                Loading earnings…
              </CardContent>
            </Card>
          ) : null
        ) : (
          <>
            <StatCard
              label="Earned, awaiting payout"
              value={`₹${money.payableRupees.toLocaleString("en-IN")}`}
              hint="Payouts are sent after your supervisor confirms attendance — usually within 24 hours."
              badge={<Badge variant="brand">Payable</Badge>}
            />

            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Payout history
              </h2>
              {money.payouts.length === 0 ? (
                <EmptyState
                  title="No payouts yet"
                  description="Completed and approved shifts will appear here."
                />
              ) : (
                <Card>
                  <ul className="divide-y divide-stroke">
                    {money.payouts.map((payout) => (
                      <li
                        key={payout.payoutId}
                        className="flex items-center justify-between px-4 py-3.5 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-ink tabular-nums">
                            ₹{payout.amountRupees.toLocaleString("en-IN")}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {new Date(payout.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                            })}
                          </p>
                        </div>
                        <Badge variant={payout.status === "SENT" ? "success" : "warning"} dot>
                          {payout.status}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          </>
        )}
      </main>

      <WorkerBottomNav active="money" />
    </div>
  );
}
