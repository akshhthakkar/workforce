"use client";

import { use, useEffect, useRef, useState } from "react";
import { Alert, Button } from "@workforce/ui";
import { DutySlip, SlipSkeletons, rupees, timeRange } from "@/components/duty-slip";
import { WorkerBottomNav, WorkerHeader } from "@/components/worker-nav";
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

/** Job detail: apply or instant-book a shift. Venue name shows once confirmed. */
export default function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [job, setJob] = useState<JobDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busyShiftId, setBusyShiftId] = useState<number | null>(null);
  // Booking commits the worker to a shift, so it takes a second tap.
  const [confirmingShiftId, setConfirmingShiftId] = useState<number | null>(null);
  const idempotencyKeysRef = useRef<Map<number, string>>(new Map());

  useEffect(() => {
    apiFetch<JobDetail>(`/jobs/${id}`)
      .then(setJob)
      .catch((caught: unknown) =>
        setError(caught instanceof Error ? caught.message : "could not load the job"),
      );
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
    let key = idempotencyKeysRef.current.get(shiftId);
    if (key === undefined) {
      key = crypto.randomUUID();
      idempotencyKeysRef.current.set(shiftId, key);
    }
    try {
      await apiFetch("/bookings/instant", {
        method: "POST",
        headers: { "Idempotency-Key": key },
        body: { shiftId },
      });
      idempotencyKeysRef.current.delete(shiftId);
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
    <div className="min-h-dvh bg-surface pb-24 md:pb-12">
      <WorkerHeader title="Shift details" backHref="/work/jobs" />

      <main className="mx-auto w-full max-w-md space-y-5 px-4 pt-5 md:max-w-5xl md:px-6 md:pt-8">
        {error !== null ? <Alert variant="danger">{error}</Alert> : null}
        {message !== null ? (
          <Alert variant="success">
            <p>{message}</p>
            <a href="/work/shifts" className="mt-1 inline-block font-semibold underline">
              Go to My shifts
            </a>
          </Alert>
        ) : null}

        {job === null ? (
          error === null ? <SlipSkeletons count={2} /> : null
        ) : (
          <div className="space-y-6 md:grid md:grid-cols-2 md:items-start md:gap-10 md:space-y-0">
            <div>
              <h1 className="text-2xl font-bold leading-tight tracking-tight text-ink">{job.title}</h1>
              <p className="mt-1 text-ink-muted">{job.venueArea}</p>
              <p className="mt-3 text-3xl font-bold tabular-nums text-brand">
                {rupees(job.payRupeesPerHour)}
                <span className="text-base font-normal text-ink-muted"> an hour</span>
              </p>
              <p className="mt-4 leading-relaxed text-ink">{job.description}</p>
              <p className="mt-3 text-sm text-ink-muted">
                {job.venueName ?? "You see the exact venue once your place is confirmed."}
              </p>
            </div>

            <div className="space-y-3">
              <h2 className="font-semibold text-ink">Choose a shift</h2>
              {job.shifts.map((shift) => {
                const busy = busyShiftId === shift.shiftId;
                const confirming = confirmingShiftId === shift.shiftId;
                return (
                  <DutySlip
                    key={shift.shiftId}
                    startsAt={shift.startsAt}
                    title={timeRange(shift.startsAt, shift.endsAt)}
                    lines={[shift.openSlots > 0 ? `${shift.openSlots} ${shift.openSlots === 1 ? "place" : "places"} left` : "Full"]}
                    stub={
                      <p className="text-sm text-ink-muted">
                        You would earn{" "}
                        <span className="text-lg font-bold tabular-nums text-ink">
                          {shift.earningsRupees === null ? "nothing, it is full" : rupees(shift.earningsRupees)}
                        </span>
                      </p>
                    }
                  >
                    {shift.openSlots > 0 ? (
                      <div className="flex gap-2">
                        <Button
                          className="flex-1"
                          variant={confirming ? "primary" : "action"}
                          disabled={busy}
                          onClick={() => {
                            if (!confirming) {
                              setConfirmingShiftId(shift.shiftId);
                              return;
                            }
                            setConfirmingShiftId(null);
                            void instantBook(shift.shiftId);
                          }}
                        >
                          {busy ? "Working…" : confirming ? "Tap again to confirm" : "Book now"}
                        </Button>
                        <Button variant="outline" disabled={busy} onClick={() => void apply(shift.shiftId)}>
                          Apply
                        </Button>
                      </div>
                    ) : null}
                  </DutySlip>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <WorkerBottomNav active="jobs" />
    </div>
  );
}
