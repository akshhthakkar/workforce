"use client";

import { use, useEffect, useRef, useState } from "react";
import { Alert, Badge, Button, Card, CardContent } from "@workforce/ui";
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
    <div className="min-h-dvh bg-surface pb-24">
      <WorkerHeader title="Shift details" backHref="/work/jobs" />

      <main className="mx-auto w-full max-w-md space-y-4 px-4 pt-5">
        {error !== null ? <Alert variant="danger">{error}</Alert> : null}
        {message !== null ? <Alert variant="success">{message}</Alert> : null}

        {job === null ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-ink-muted">
              Loading job details…
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-5">
            <Card>
              <CardContent className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <h1 className="text-xl font-bold tracking-tight text-ink">{job.title}</h1>
                  <Badge variant="brand">₹{job.payRupeesPerHour}/hr</Badge>
                </div>
                <p className="text-sm text-ink-muted">
                  {job.venueArea}
                  {job.venueName !== null
                    ? ` · ${job.venueName}`
                    : " · exact venue after confirmation"}
                </p>
                <p className="text-sm leading-relaxed text-ink">{job.description}</p>
              </CardContent>
            </Card>

            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Available shifts
              </h2>
              {job.shifts.map((shift) => (
                <Card key={shift.shiftId}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">
                        {formatWhen(shift.startsAt)} →{" "}
                        {new Date(shift.endsAt).toLocaleTimeString("en-IN", {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </p>
                      <Badge variant={shift.openSlots > 0 ? "success" : "neutral"}>
                        {shift.openSlots > 0 ? `${shift.openSlots} open` : "Full"}
                      </Badge>
                    </div>
                    <p className="text-xs text-ink-muted">
                      Estimated earnings:{" "}
                      <span className="font-semibold text-ink tabular-nums">
                        ₹{shift.earningsRupees ?? "—"}
                      </span>
                    </p>
                    {shift.openSlots > 0 ? (
                      <div className="flex gap-2 pt-1">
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
                          variant="outline"
                          disabled={busyShiftId === shift.shiftId}
                          onClick={() => void apply(shift.shiftId)}
                        >
                          Apply
                        </Button>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </main>

      <WorkerBottomNav active="jobs" />
    </div>
  );
}
