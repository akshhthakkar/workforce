"use client";

import { use, useEffect, useState } from "react";
import { Button } from "@workforce/ui";
import { ApiError, apiFetch } from "@/lib/api";

type JobDetail = {
  jobId: number;
  title: string;
  description: string;
  venueName: string | null;
  venueArea: string;
  payRupeesPerHour: number;
  shifts: Array<{
    shiftId: number;
    startsAt: string;
    endsAt: string;
    openSlots: number;
    earningsRupees: number | null;
  }>;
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

/** Job detail: apply or instant-book a shift. Venue name shows once confirmed. */
export default function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [job, setJob] = useState<JobDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyShiftId, setBusyShiftId] = useState<number | null>(null);

  useEffect(() => {
    apiFetch<JobDetail>(`/jobs/${id}`)
      .then(setJob)
      .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "could not load the job"));
  }, [id]);

  function handleApiError(caught: unknown, fallback: string): void {
    if (caught instanceof ApiError) {
      if (caught.problem.code === "UNAUTHENTICATED" || caught.problem.code === "INVALID_TOKEN") {
        window.location.assign("/work/sign-in");
        return;
      }
      if (caught.problem.code === "PROFILE_INCOMPLETE") {
        window.location.assign("/work/onboarding");
        return;
      }
      setError(caught.problem.detail ?? caught.problem.title);
    } else {
      setError(caught instanceof Error ? caught.message : fallback);
    }
  }

  async function instantBook(shiftId: number): Promise<void> {
    setBusyShiftId(shiftId);
    setError(null);
    setMessage(null);
    try {
      await apiFetch("/bookings/instant", {
        method: "POST",
        body: { shiftId },
      });
      setMessage("You're booked. See it under My shifts.");
    } catch (caught) {
      handleApiError(caught, "could not book this shift");
    } finally {
      setBusyShiftId(null);
    }
  }

  async function apply(shiftId: number): Promise<void> {
    setBusyShiftId(shiftId);
    setError(null);
    setMessage(null);
    try {
      await apiFetch("/applications", { method: "POST", body: { shiftId } });
      setMessage("Applied. You'll hear back when the business decides.");
    } catch (caught) {
      handleApiError(caught, "could not apply for this shift");
    } finally {
      setBusyShiftId(null);
    }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md px-4 pb-24 pt-6">
      <a href="/work/jobs" className="text-sm text-ink-muted">
        ← Back to jobs
      </a>

      {error !== null ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {message !== null ? (
        <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>
      ) : null}

      {job === null ? (
        <p className="mt-8 text-sm text-ink-muted">Loading…</p>
      ) : (
        <div className="mt-4">
          <h1 className="text-2xl font-bold">{job.title}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {job.venueArea}
            {job.venueName !== null ? ` · ${job.venueName}` : " · exact venue after confirmation"}
          </p>
          <p className="mt-2 font-medium text-brand">₹{job.payRupeesPerHour}/hr</p>
          <p className="mt-4 text-sm leading-relaxed text-ink">{job.description}</p>

          <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-ink-muted">Shifts</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {job.shifts.map((shift) => (
              <li key={shift.shiftId} className="rounded-xl border border-brand/15 bg-white p-4">
                <p className="text-sm font-medium">
                  {formatWhen(shift.startsAt)} → {new Date(shift.endsAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  {shift.openSlots > 0
                    ? `${shift.openSlots} open · earn ₹${shift.earningsRupees ?? "—"}`
                    : "full"}
                </p>
                {shift.openSlots > 0 ? (
                  <div className="mt-3 flex gap-2">
                    <Button
                      size="sm"
                      variant="action"
                      disabled={busyShiftId === shift.shiftId}
                      onClick={() => void instantBook(shift.shiftId)}
                    >
                      Book instantly
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busyShiftId === shift.shiftId}
                      onClick={() => void apply(shift.shiftId)}
                    >
                      Apply
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      )}

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 mx-auto flex w-full max-w-md justify-around border-t border-brand/10 bg-white py-3"
      >
        <a href="/work/jobs" className="text-sm font-medium text-brand">
          Jobs
        </a>
        <a href="/work/shifts" className="text-sm text-ink-muted">
          My shifts
        </a>
        <span className="text-sm text-ink-muted">Money</span>
      </nav>
    </main>
  );
}
