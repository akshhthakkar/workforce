"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@workforce/ui";
import { ApiError, apiFetch } from "@/lib/api";

type WorkerItem = {
  userId: number;
  email: string | null;
  fullName: string;
  phone: string;
  area: string;
  languages: string[];
  createdAt: string;
  phoneVerification: { status: string; method: string; at: string } | null;
};

type WorkersPage = { items: WorkerItem[]; nextCursor: number | null; hasNextPage: boolean };

/**
 * Staff console: the worker list with phone verification by calling
 * (ADR 0002 — no SMS in Stage 1; staff call the number, then mark the result).
 */
export default function OpsWorkersPage() {
  const [page, setPage] = useState<WorkersPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<number | null>(null);

  const load = useCallback(async (cursor?: number) => {
    setError(null);
    try {
      const query = cursor !== undefined ? `?cursor=${cursor}&limit=25` : "?limit=25";
      const result = await apiFetch<WorkersPage>(`/ops/workers${query}`);
      setPage(result);
    } catch (caught) {
      if (caught instanceof ApiError && caught.problem.code === "MFA_REQUIRED") {
        window.location.assign("/sign-in");
        return;
      }
      setError(caught instanceof Error ? caught.message : "could not load workers");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function recordCall(userId: number, status: "VERIFIED" | "REJECTED"): Promise<void> {
    setBusyUserId(userId);
    setError(null);
    try {
      await apiFetch("/ops/verifications", {
        method: "POST",
        body: { subjectUserId: userId, status },
      });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "could not record the verification");
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <div>
      <h1 className="text-xl font-bold">Workers</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Call the number, then record the result. Verified workers can be booked onto shifts.
      </p>

      {error !== null ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {page === null ? (
        <p className="mt-8 text-sm text-ink-muted">Loading…</p>
      ) : page.items.length === 0 ? (
        <p className="mt-8 text-sm text-ink-muted">
          No workers yet. Share the /work link from the landing page.
        </p>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {page.items.map((worker) => (
            <li key={worker.userId} className="rounded-xl border border-brand/15 bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-semibold">{worker.fullName}</p>
                  <p className="text-sm text-ink-muted">
                    {worker.area} · speaks {worker.languages.join(", ")}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    worker.phoneVerification?.status === "VERIFIED"
                      ? "bg-green-100 text-green-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {worker.phoneVerification?.status === "VERIFIED"
                    ? "phone verified"
                    : "phone unverified"}
                </span>
              </div>
              <p className="mt-2 text-sm">
                <a className="text-brand underline" href={`tel:${worker.phone}`}>
                  {worker.phone}
                </a>
                {worker.email !== null ? <span className="text-ink-muted"> · {worker.email}</span> : null}
              </p>
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  variant="action"
                  disabled={busyUserId === worker.userId}
                  onClick={() => void recordCall(worker.userId, "VERIFIED")}
                >
                  Called — verified
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busyUserId === worker.userId}
                  onClick={() => void recordCall(worker.userId, "REJECTED")}
                >
                  No answer / rejected
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {page !== null && page.hasNextPage && page.nextCursor !== null ? (
        <Button className="mt-4" variant="outline" onClick={() => void load(page.nextCursor ?? undefined)}>
          Load more
        </Button>
      ) : null}
    </div>
  );
}
