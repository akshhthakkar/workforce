"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@workforce/ui";
import { ApiError, apiFetch } from "@/lib/api";

type StaffingOrder = {
  orderId: number;
  title: string;
  status: "REQUESTED" | "QUOTED" | "APPROVED" | "REJECTED" | "IN_PROGRESS" | "COMPLETED";
  slotsTotal: number;
  days: number;
  quotedRupees: number | null;
  jobId: number | null;
  createdAt: string;
};

const rupees = (value: number): string => `₹${value.toLocaleString("en-IN")}`;

function statusBadge(status: StaffingOrder["status"]): string {
  if (status === "APPROVED" || status === "IN_PROGRESS" || status === "COMPLETED") {
    return "bg-green-100 text-green-800";
  }
  if (status === "REJECTED") {
    return "bg-red-100 text-red-800";
  }
  return "bg-amber-100 text-amber-800";
}

/**
 * Managed staffing (plan v2 Stage 4): the business describes the need, ops
 * quote a price, and approval generates the job + shifts — replacements are
 * handled from the opt-in backup pool, so nobody has to chase workers.
 */
export default function BusinessStaffingPage() {
  const [orders, setOrders] = useState<StaffingOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [venueName, setVenueName] = useState("");
  const [venueArea, setVenueArea] = useState("");
  const [venueLat, setVenueLat] = useState("23.0225");
  const [venueLng, setVenueLng] = useState("72.5714");
  const [payRupeesPerHour, setPayRupeesPerHour] = useState("");
  const [slotsTotal, setSlotsTotal] = useState("1");
  const [days, setDays] = useState("1");
  const [shiftsPerDay, setShiftsPerDay] = useState("1");

  const loadOrders = useCallback(async () => {
    setError(null);
    try {
      const page = await apiFetch<{ items: StaffingOrder[] }>("/staffing-orders/mine");
      setOrders(page.items);
    } catch (caught) {
      if (caught instanceof ApiError && caught.problem.code === "PROFILE_INCOMPLETE") {
        window.location.assign("/business-onboarding");
        return;
      }
      setError(caught instanceof Error ? caught.message : "could not load your staffing requests");
      setOrders([]);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  async function requestStaffing(): Promise<void> {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiFetch("/staffing-orders", {
        method: "POST",
        body: {
          title,
          description,
          venueName,
          venueArea,
          venueLat: Number(venueLat),
          venueLng: Number(venueLng),
          payRupeesPerHour: Number(payRupeesPerHour),
          slotsTotal: Number(slotsTotal),
          shiftsPerDay: Number(shiftsPerDay),
          days: Number(days),
        },
      });
      setMessage("Request sent. Our team will quote a price for you to approve.");
      setTitle("");
      setDescription("");
      await loadOrders();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.problem.detail ?? caught.problem.title);
      } else {
        setError(caught instanceof Error ? caught.message : "could not send the request");
      }
    } finally {
      setBusy(false);
    }
  }

  async function decideOrder(orderId: number, approve: boolean): Promise<void> {
    setError(null);
    setMessage(null);
    try {
      if (approve) {
        const result = await apiFetch<{ jobId: number | null }>(
          `/staffing-orders/${orderId}/approve`,
          { method: "POST" },
        );
        setMessage(
          result.jobId !== null
            ? `Approved — job #${result.jobId} created with its shifts.`
            : "Approved.",
        );
      } else {
        await apiFetch(`/staffing-orders/${orderId}/reject`, { method: "POST" });
        setMessage("Rejected.");
      }
      await loadOrders();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.problem.detail ?? caught.problem.title);
      } else {
        setError(caught instanceof Error ? caught.message : "could not record the decision");
      }
    }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Let us arrange it</h1>
        <a href="/business" className="text-sm text-ink-muted">
          ← Back
        </a>
      </div>
      <p className="mt-1 text-sm text-ink-muted">
        Our team finds, schedules and replaces the workers for you.
      </p>

      <form
        className="mt-6 flex flex-col gap-4 rounded-xl border border-brand/15 bg-white p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void requestStaffing();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="text-sm font-medium" htmlFor="title">
              What do you need?
            </label>
            <input
              id="title"
              required
              minLength={4}
              placeholder="6 banquet servers for a wedding"
              className="mt-1 h-11 w-full rounded-lg border border-brand/20 px-3 text-base"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-sm font-medium" htmlFor="description">
              Duties and expectations
            </label>
            <textarea
              id="description"
              required
              minLength={10}
              rows={3}
              placeholder="Serving, refilling, guest guidance. Meals provided."
              className="mt-1 w-full rounded-lg border border-brand/20 px-3 py-2 text-base"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="venue-name">
              Venue name
            </label>
            <input
              id="venue-name"
              required
              className="mt-1 h-11 w-full rounded-lg border border-brand/20 px-3 text-base"
              value={venueName}
              onChange={(event) => setVenueName(event.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="venue-area">
              Area
            </label>
            <input
              id="venue-area"
              required
              placeholder="Maninagar, Ahmedabad"
              className="mt-1 h-11 w-full rounded-lg border border-brand/20 px-3 text-base"
              value={venueArea}
              onChange={(event) => setVenueArea(event.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-sm font-medium" htmlFor="venue-lat">
                Latitude
              </label>
              <input
                id="venue-lat"
                required
                inputMode="decimal"
                className="mt-1 h-11 w-full rounded-lg border border-brand/20 px-3 text-base"
                value={venueLat}
                onChange={(event) => setVenueLat(event.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium" htmlFor="venue-lng">
                Longitude
              </label>
              <input
                id="venue-lng"
                required
                inputMode="decimal"
                className="mt-1 h-11 w-full rounded-lg border border-brand/20 px-3 text-base"
                value={venueLng}
                onChange={(event) => setVenueLng(event.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="pay">
              Pay per hour (₹)
            </label>
            <input
              id="pay"
              required
              inputMode="numeric"
              placeholder="120"
              className="mt-1 h-11 w-full rounded-lg border border-brand/20 px-3 text-base"
              value={payRupeesPerHour}
              onChange={(event) => setPayRupeesPerHour(event.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="slots">
              Workers needed
            </label>
            <input
              id="slots"
              required
              type="number"
              min={1}
              max={500}
              className="mt-1 h-11 w-full rounded-lg border border-brand/20 px-3 text-base"
              value={slotsTotal}
              onChange={(event) => setSlotsTotal(event.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="days">
              Days
            </label>
            <input
              id="days"
              required
              type="number"
              min={1}
              max={30}
              className="mt-1 h-11 w-full rounded-lg border border-brand/20 px-3 text-base"
              value={days}
              onChange={(event) => setDays(event.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-sm font-medium" htmlFor="shifts-per-day">
              Shifts per day
            </label>
            <input
              id="shifts-per-day"
              required
              type="number"
              min={1}
              max={3}
              className="mt-1 h-11 w-full rounded-lg border border-brand/20 px-3 text-base"
              value={shiftsPerDay}
              onChange={(event) => setShiftsPerDay(event.target.value)}
            />
          </div>
        </div>

        <Button type="submit" variant="action" disabled={busy}>
          {busy ? "Sending…" : "Request staffing"}
        </Button>
      </form>

      {message !== null ? <p className="mt-4 text-sm text-brand">{message}</p> : null}
      {error !== null ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <h2 className="mt-10 text-xl font-bold">My staffing requests</h2>
      {orders === null ? (
        <p className="mt-4 text-sm text-ink-muted">Loading…</p>
      ) : orders.length === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">Nothing requested yet.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {orders.map((order) => (
            <li key={order.orderId} className="rounded-xl border border-brand/15 bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-semibold">{order.title}</p>
                  <p className="text-sm text-ink-muted">
                    {order.slotsTotal} worker{order.slotsTotal > 1 ? "s" : ""} ·{" "}
                    {order.days} day{order.days > 1 ? "s" : ""} ·{" "}
                    {new Date(order.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusBadge(order.status)}`}
                >
                  {order.status === "APPROVED" ? "approved" : order.status.toLowerCase()}
                </span>
              </div>

              {order.quotedRupees !== null ? (
                <p className="mt-2 text-sm">
                  Quoted: <span className="font-semibold">{rupees(order.quotedRupees)}</span>
                </p>
              ) : null}
              {order.jobId !== null ? (
                <p className="mt-1 text-sm text-ink-muted">Job #{order.jobId} created.</p>
              ) : null}

              {order.status === "QUOTED" ? (
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    variant="action"
                    onClick={() => void decideOrder(order.orderId, true)}
                  >
                    Approve quote
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void decideOrder(order.orderId, false)}
                  >
                    Reject
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
