"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type MyShift = {
  bookingId: number;
  shiftId: number;
  title: string;
  venueName: string;
  venueArea: string;
  startsAt: string;
  endsAt: string;
  earningsRupees: number | null;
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

/** My shifts: confirmed bookings with the exact venue (masking ended). */
export default function ShiftsPage() {
  const [items, setItems] = useState<MyShift[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ items: MyShift[] }>("/bookings/mine")
      .then((page) => setItems(page.items))
      .catch((caught: unknown) => {
        const message = caught instanceof Error ? caught.message : "could not load your shifts";
        setError(message);
        setItems([]);
      });
  }, []);

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md px-4 pb-24 pt-6">
      <h1 className="text-2xl font-bold">My shifts</h1>

      {error !== null ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {items === null ? (
        <p className="mt-8 text-sm text-ink-muted">Loading…</p>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-xl border border-brand/15 bg-white p-4 text-sm text-ink-muted">
          No confirmed shifts yet.{" "}
          <a className="text-brand underline" href="/work/jobs">
            Browse jobs
          </a>
        </div>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {items.map((shift) => (
            <li key={shift.bookingId} className="rounded-xl border border-brand/15 bg-white p-4">
              <p className="font-semibold">{shift.title}</p>
              <p className="mt-1 text-sm">
                {formatWhen(shift.startsAt)} →{" "}
                {new Date(shift.endsAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                {shift.venueName}, {shift.venueArea}
              </p>
              {shift.earningsRupees !== null ? (
                <p className="mt-2 font-medium text-brand">You earn ₹{shift.earningsRupees}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 mx-auto flex w-full max-w-md justify-around border-t border-brand/10 bg-white py-3"
      >
        <a href="/work/jobs" className="text-sm text-ink-muted">
          Jobs
        </a>
        <a href="/work/shifts" className="text-sm font-medium text-brand">
          My shifts
        </a>
        <span className="text-sm text-ink-muted">Money</span>
      </nav>
    </main>
  );
}
