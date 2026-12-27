"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  PageHeader,
  StatCard,
} from "@workforce/ui";
import { ApiError, apiFetch } from "@/lib/api";

type OpsStaffingOrder = {
  orderId: number;
  title: string;
  status: "REQUESTED" | "QUOTED" | "APPROVED";
  venueArea: string;
  payRupeesPerHour: number;
  slotsTotal: number;
  shiftsPerDay: number;
  days: number;
  quotedRupees: number | null;
  jobId: number | null;
  createdAt: string;
};

const rupees = (value: number): string => `₹${value.toLocaleString("en-IN")}`;

/**
 * The ops staffing queue (plan v2 Stage 4): quote requested orders, watch
 * quoted ones for the business decision, and see the job each approved
 * order generated.
 */
export default function OpsStaffingPage() {
  const [orders, setOrders] = useState<OpsStaffingOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
  const [quotes, setQuotes] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setError(null);
    try {
      const page = await apiFetch<{ items: OpsStaffingOrder[] }>("/ops/staffing/orders");
      setOrders(page.items);
    } catch (caught) {
      if (caught instanceof ApiError && caught.problem.code === "MFA_REQUIRED") {
        window.location.assign("/sign-in");
        return;
      }
      setError(caught instanceof Error ? caught.message : "could not load the staffing queue");
      setOrders([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitQuote(orderId: number): Promise<void> {
    const raw = quotes[orderId] ?? "";
    const quotedRupees = Number(raw);
    if (raw.length === 0 || !Number.isInteger(quotedRupees) || quotedRupees <= 0) {
      setError("Enter the quoted amount in whole rupees.");
      return;
    }
    setBusyOrderId(orderId);
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/ops/staffing/orders/${orderId}/quote`, {
        method: "POST",
        body: { quotedRupees },
      });
      setMessage(`Quote sent for order #${orderId}.`);
      setQuotes((current) => {
        const next = { ...current };
        delete next[orderId];
        return next;
      });
      await load();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.problem.detail ?? caught.problem.title);
      } else {
        setError(caught instanceof Error ? caught.message : "could not send the quote");
      }
    } finally {
      setBusyOrderId(null);
    }
  }

  const requested = orders?.filter((order) => order.status === "REQUESTED") ?? [];
  const quoted = orders?.filter((order) => order.status === "QUOTED") ?? [];
  const approved = orders?.filter((order) => order.status === "APPROVED") ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Staffing queue"
        description="Managed staffing requests — quote them, then the business approves or rejects."
      />

      {message !== null ? <Alert variant="success">{message}</Alert> : null}
      {error !== null ? <Alert variant="danger">{error}</Alert> : null}

      {orders === null ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-ink-muted">
            Loading staffing queue…
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Needs a Quote"
              value={requested.length}
              badge={<Badge variant={requested.length > 0 ? "warning" : "neutral"}>Pending</Badge>}
            />
            <StatCard
              label="Awaiting Approval"
              value={quoted.length}
              badge={<Badge variant="info">Quoted</Badge>}
            />
            <StatCard
              label="Approved Orders"
              value={approved.length}
              badge={<Badge variant="success">Active</Badge>}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Needs a quote ({requested.length})</CardTitle>
              <CardDescription>Send a total price quote in whole rupees.</CardDescription>
            </CardHeader>
            <CardContent>
              {requested.length === 0 ? (
                <EmptyState title="Nothing waiting on a quote" />
              ) : (
                <ul className="divide-y divide-stroke">
                  {requested.map((order) => (
                    <li key={order.orderId} className="py-4 first:pt-0 last:pb-0 text-sm">
                      <p className="font-semibold text-ink">{order.title}</p>
                      <p className="mt-0.5 text-ink-muted">
                        {order.venueArea} · {order.slotsTotal} worker
                        {order.slotsTotal > 1 ? "s" : ""} · {order.days} day
                        {order.days > 1 ? "s" : ""} · {order.shiftsPerDay} shift
                        {order.shiftsPerDay > 1 ? "s" : ""}/day · {rupees(order.payRupeesPerHour)}/hr
                      </p>
                      <form
                        className="mt-3 flex flex-wrap items-center gap-2"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void submitQuote(order.orderId);
                        }}
                      >
                        <label className="sr-only" htmlFor={`quote-${order.orderId}`}>
                          Quoted rupees for {order.title}
                        </label>
                        <Input
                          id={`quote-${order.orderId}`}
                          required
                          inputMode="numeric"
                          placeholder="Quoted amount (₹)"
                          className="h-9 w-48"
                          value={quotes[order.orderId] ?? ""}
                          onChange={(event) =>
                            setQuotes((current) => ({
                              ...current,
                              [order.orderId]: event.target.value,
                            }))
                          }
                        />
                        <Button type="submit" size="sm" disabled={busyOrderId === order.orderId}>
                          {busyOrderId === order.orderId ? "Sending…" : "Send quote"}
                        </Button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Awaiting business approval ({quoted.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {quoted.length === 0 ? (
                  <p className="text-sm text-ink-muted">No quotes pending a decision.</p>
                ) : (
                  <ul className="divide-y divide-stroke text-sm">
                    {quoted.map((order) => (
                      <li
                        key={order.orderId}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                      >
                        <div>
                          <p className="font-semibold text-ink">{order.title}</p>
                          <p className="text-ink-muted">
                            {order.venueArea} · {order.slotsTotal} worker
                            {order.slotsTotal > 1 ? "s" : ""}
                          </p>
                        </div>
                        <Badge variant="info">
                          {order.quotedRupees !== null ? rupees(order.quotedRupees) : "—"}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Approved ({approved.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {approved.length === 0 ? (
                  <p className="text-sm text-ink-muted">No approved orders yet.</p>
                ) : (
                  <ul className="divide-y divide-stroke text-sm">
                    {approved.map((order) => (
                      <li
                        key={order.orderId}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                      >
                        <div>
                          <p className="font-semibold text-ink">{order.title}</p>
                          <p className="text-ink-muted">
                            {order.venueArea} · Job #{order.jobId ?? "—"}
                          </p>
                        </div>
                        <Badge variant="success">
                          {order.quotedRupees !== null ? rupees(order.quotedRupees) : "—"}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
