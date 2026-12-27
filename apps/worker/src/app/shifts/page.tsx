"use client";

import { useCallback, useEffect, useState } from "react";
import { Alert, Button, buttonVariants, EmptyState } from "@workforce/ui";
import { DutySlip, SlipSkeletons, rupees, timeRange } from "@/components/duty-slip";
import { WorkerBottomNav, WorkerHeader } from "@/components/worker-nav";
import { ApiError, apiFetch } from "@/lib/api";

type MyShift = {
  bookingId: number;
  shiftId: number;
  title: string;
  venueName: string;
  venueArea: string;
  startsAt: string;
  endsAt: string;
  earningsRupees: number | null;
  status: string;
  attendanceId: number | null;
};

/** My shifts: confirmed bookings with check-in / check-out actions. */
export default function ShiftsPage() {
  const [items, setItems] = useState<MyShift[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [codes, setCodes] = useState<Record<number, string>>({});
  const [busyBookingId, setBusyBookingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const page = await apiFetch<{ items: MyShift[] }>("/bookings/mine");
      setItems(page.items);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "could not load your shifts");
      setItems([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function checkIn(shift: MyShift): Promise<void> {
    const code = (codes[shift.bookingId] ?? "").trim();
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit check-in code from your supervisor.");
      return;
    }
    setBusyBookingId(shift.bookingId);
    setError(null);
    setMessage(null);
    try {
      await apiFetch("/attendance/check-in", {
        method: "POST",
        body: { shiftId: shift.shiftId, code },
      });
      setMessage("Checked in. Have a great shift!");
      setCodes((current) => {
        const next = { ...current };
        delete next[shift.bookingId];
        return next;
      });
      await load();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(
          caught.problem.status === 429
            ? "Too many check-in attempts. Please wait 15 minutes and try again."
            : (caught.problem.detail ?? caught.problem.title),
        );
      } else {
        setError(caught instanceof Error ? caught.message : "could not check in");
      }
    } finally {
      setBusyBookingId(null);
    }
  }

  async function checkOut(shift: MyShift): Promise<void> {
    if (shift.attendanceId === null) return;
    setBusyBookingId(shift.bookingId);
    setError(null);
    setMessage(null);
    try {
      await apiFetch(`/attendance/${shift.attendanceId}/check-out`, {
        method: "POST",
      });
      setMessage("Checked out. Earnings will be processed after approval.");
      await load();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.problem.detail ?? caught.problem.title);
      } else {
        setError(caught instanceof Error ? caught.message : "could not check out");
      }
    } finally {
      setBusyBookingId(null);
    }
  }

  return (
    <div className="min-h-dvh bg-surface pb-24 md:pb-12">
      <WorkerHeader title="My shifts" />

      <main className="mx-auto grid w-full max-w-md grid-cols-1 items-start gap-3 px-4 pt-5 md:max-w-5xl md:grid-cols-2 md:px-6 md:pt-8 [&>[role=alert]]:col-span-full [&>[role=status]]:col-span-full">
        {message !== null ? <Alert variant="success">{message}</Alert> : null}
        {error !== null ? <Alert variant="danger">{error}</Alert> : null}

        {items === null ? (
          <SlipSkeletons count={2} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No confirmed shifts yet"
            description="Book or apply for a shift and it shows up here."
            action={
              <a href="/work/jobs" className={buttonVariants({ size: "sm", variant: "primary" })}>
                Find a shift
              </a>
            }
          />
        ) : (
          items.map((shift) => {
            const checkedIn = shift.status === "CHECKED_IN";
            const busy = busyBookingId === shift.bookingId;
            const code = codes[shift.bookingId] ?? "";

            return (
              <DutySlip
                key={shift.bookingId}
                startsAt={shift.startsAt}
                title={shift.title}
                lines={[timeRange(shift.startsAt, shift.endsAt), `${shift.venueName}, ${shift.venueArea}`]}
                stub={
                  <div className="flex items-baseline justify-between">
                    <p className="text-lg font-bold tabular-nums text-ink">
                      {shift.earningsRupees === null ? "" : rupees(shift.earningsRupees)}
                    </p>
                    <p className={`text-sm font-medium ${checkedIn ? "text-info" : "text-success"}`}>
                      {checkedIn ? "You are checked in" : "Confirmed"}
                    </p>
                  </div>
                }
              >
                {shift.status === "CONFIRMED" ? (
                  <form
                    className="space-y-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void checkIn(shift);
                    }}
                  >
                    <label className="block text-sm text-ink-muted" htmlFor={`checkin-${shift.bookingId}`}>
                      At the venue, enter the 6-digit code from your supervisor
                    </label>
                    <input
                      id={`checkin-${shift.bookingId}`}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="000000"
                      className="h-14 w-full rounded-xl border border-stroke bg-surface text-center text-2xl font-bold tracking-[0.5em] tabular-nums text-ink placeholder:text-ink-muted/30 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                      value={code}
                      onChange={(event) =>
                        setCodes((current) => ({ ...current, [shift.bookingId]: event.target.value.replace(/\D/g, "") }))
                      }
                    />
                    <Button type="submit" variant="action" className="w-full" disabled={busy || code.length !== 6}>
                      {busy ? "Checking in…" : "Check in"}
                    </Button>
                  </form>
                ) : null}

                {checkedIn && shift.attendanceId !== null ? (
                  <Button className="w-full" disabled={busy} onClick={() => void checkOut(shift)}>
                    {busy ? "Checking out…" : "Check out"}
                  </Button>
                ) : null}
              </DutySlip>
            );
          })
        )}
      </main>

      <WorkerBottomNav active="shifts" />
    </div>
  );
}
