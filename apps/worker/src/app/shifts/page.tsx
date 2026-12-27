"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  buttonVariants,
  Card,
  CardContent,
  EmptyState,
  Input,
} from "@workforce/ui";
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

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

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
    <div className="min-h-dvh bg-surface pb-24">
      <WorkerHeader title="My shifts" />

      <main className="mx-auto w-full max-w-md space-y-4 px-4 pt-5">
        {message !== null ? <Alert variant="success">{message}</Alert> : null}
        {error !== null ? <Alert variant="danger">{error}</Alert> : null}

        {items === null ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-ink-muted">
              Loading your shifts…
            </CardContent>
          </Card>
        ) : items.length === 0 ? (
          <EmptyState
            title="No confirmed shifts yet"
            description="Browse open shifts near you and book or apply."
            action={
              <a
                href="/work/jobs"
                className={buttonVariants({ size: "sm", variant: "primary" })}
              >
                Browse jobs
              </a>
            }
          />
        ) : (
          <div className="space-y-3">
            {items.map((shift) => {
              const checkedIn = shift.status === "CHECKED_IN";
              const confirmed = shift.status === "CONFIRMED";
              const busy = busyBookingId === shift.bookingId;

              return (
                <Card key={shift.bookingId}>
                  <CardContent className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-ink">{shift.title}</p>
                      <Badge variant={checkedIn ? "info" : "success"} dot>
                        {checkedIn ? "Checked in" : "Confirmed"}
                      </Badge>
                    </div>
                    <p className="text-sm text-ink">
                      {formatWhen(shift.startsAt)} →{" "}
                      {new Date(shift.endsAt).toLocaleTimeString("en-IN", {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                    <p className="text-sm text-ink-muted">
                      {shift.venueName}, {shift.venueArea}
                    </p>
                    {shift.earningsRupees !== null ? (
                      <p className="text-sm font-semibold text-brand tabular-nums">
                        You earn ₹{shift.earningsRupees.toLocaleString("en-IN")}
                      </p>
                    ) : null}

                    {confirmed ? (
                      <form
                        className="flex items-center gap-2 pt-1"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void checkIn(shift);
                        }}
                      >
                        <label className="sr-only" htmlFor={`checkin-${shift.bookingId}`}>
                          6-digit check-in code for {shift.title}
                        </label>
                        <Input
                          id={`checkin-${shift.bookingId}`}
                          inputMode="numeric"
                          pattern="[0-9]{6}"
                          maxLength={6}
                          required
                          placeholder="6-digit code"
                          className="h-9 flex-1 tracking-widest"
                          value={codes[shift.bookingId] ?? ""}
                          onChange={(event) =>
                            setCodes((current) => ({
                              ...current,
                              [shift.bookingId]: event.target.value,
                            }))
                          }
                        />
                        <Button type="submit" size="sm" variant="action" disabled={busy}>
                          {busy ? "Checking in…" : "Check in"}
                        </Button>
                      </form>
                    ) : null}

                    {checkedIn && shift.attendanceId !== null ? (
                      <div className="pt-1">
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busy}
                          onClick={() => void checkOut(shift)}
                        >
                          {busy ? "Checking out…" : "Check out"}
                        </Button>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      <WorkerBottomNav active="shifts" />
    </div>
  );
}
