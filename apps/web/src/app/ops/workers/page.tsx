"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workforce/ui";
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
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Workers"
        description="Call the worker's phone number, then record the verification result."
      />

      {error !== null ? <Alert variant="danger">{error}</Alert> : null}

      {page === null ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-ink-muted">
            Loading workers…
          </CardContent>
        </Card>
      ) : page.items.length === 0 ? (
        <EmptyState
          title="No workers yet"
          description="Share the /work link from the landing page to onboard workers."
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Worker</TableHead>
                <TableHead>Area & Languages</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {page.items.map((worker) => {
                const verified = worker.phoneVerification?.status === "VERIFIED";
                return (
                  <TableRow key={worker.userId}>
                    <TableCell className="font-semibold">{worker.fullName}</TableCell>
                    <TableCell className="text-ink-muted">
                      <p className="text-ink">{worker.area}</p>
                      <p className="text-xs">Speaks {worker.languages.join(", ")}</p>
                    </TableCell>
                    <TableCell>
                      <a className="font-medium text-brand hover:underline" href={`tel:${worker.phone}`}>
                        {worker.phone}
                      </a>
                      {worker.email !== null ? (
                        <p className="text-xs text-ink-muted">{worker.email}</p>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Badge variant={verified ? "success" : "warning"} dot>
                        {verified ? "Phone verified" : "Unverified"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        <Button
                          size="xs"
                          variant="action"
                          disabled={busyUserId === worker.userId}
                          onClick={() => void recordCall(worker.userId, "VERIFIED")}
                        >
                          Verify
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          disabled={busyUserId === worker.userId}
                          onClick={() => void recordCall(worker.userId, "REJECTED")}
                        >
                          Reject
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      {page !== null && page.hasNextPage && page.nextCursor !== null ? (
        <div>
          <Button variant="outline" onClick={() => void load(page.nextCursor ?? undefined)}>
            Load more
          </Button>
        </div>
      ) : null}
    </div>
  );
}
