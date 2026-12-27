"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@workforce/ui";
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
 * order generated. Replacements run from /ops/today via the backup pool.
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
    <div>
      <h1 className="text-xl font-bold">Staffing queue</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Managed staffing requests — quote them, then the business approves or rejects.
      </p>

      {message !== null ? <p className="mt-3 text-sm text-brand">{message}</p> : null}
      {error !== null ? (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {orders === null ? (
        <p className="mt-6 text-sm text-ink-muted">Loading…</p>
      ) : (
        <>
          <h2 className="mt-6 font-semibold">Needs a quote ({requested.length})</h2>
          {requested.length === 0 ? (
            <p className="mt-2 text-sm text-ink-muted">Nothing waiting on a quote.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {requested.map((order) => (
                <li
                  key={order.orderId}
                  className="rounded-xl border border-brand/15 bg-white p-4 text-sm"
                >
                  <p className="font-semibold">{order.title}</p>
                  <p className="text-ink-muted">
                    {order.venueArea} · {order.slotsTotal} worker
                    {order.slotsTotal > 1 ? "s" : ""} · {order.days} day
                    {order.days > 1 ? "s" : ""} · {order.shiftsPerDay} shift
                    {order.shiftsPerDay > 1 ? "s" : ""}/day ·{" "}
                    {rupees(order.payRupeesPerHour)}/hr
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
                    <input
                      id={`quote-${order.orderId}`}
                      required
                      inputMode="numeric"
                      placeholder="Quoted amount (₹)"
                      className="h-9 rounded-lg border border-brand/20 px-3 text-sm"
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

          <h2 className="mt-8 font-semibold">Awaiting business approval ({quoted.length})</h2>
          {quoted.length === 0 ? (
            <p className="mt-2 text-sm text-ink-muted">No quotes pending a decision.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {quoted.map((order) => (
                <li key={order.orderId} className="rounded-xl border border-brand/15 bg-white p-3 text-sm">
                  <span className="font-semibold">{order.title}</span> · {order.venueArea} ·{" "}
                  {order.slotsTotal} worker{order.slotsTotal > 1 ? "s" : ""} ·{" "}
                  <span className="font-semibold">
                    {order.quotedRupees !== null ? rupees(order.quotedRupees) : "—"}
                  </span>{" "}
                  quoted
                </li>
              ))}
            </ul>
          )}

          <h2 className="mt-8 font-semibold">Approved ({approved.length})</h2>
          {approved.length === 0 ? (
            <p className="mt-2 text-sm text-ink-muted">No approved orders yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {approved.map((order) => (
                <li key={order.orderId} className="rounded-xl border border-brand/15 bg-white p-3 text-sm">
                  <span className="font-semibold">{order.title}</span> · {order.venueArea} ·{" "}
                  {order.quotedRupees !== null ? rupees(order.quotedRupees) : "—"} · job #
                  {order.jobId ?? "—"}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
