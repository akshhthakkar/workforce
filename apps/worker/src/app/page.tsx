"use client";

import { useEffect, useState } from "react";
import { buttonVariants } from "@workforce/ui";
import { DutySlip, SlipSkeletons, rupees, startTime } from "@/components/duty-slip";
import { WorkerBottomNav, WorkerHeader } from "@/components/worker-nav";
import { apiFetch } from "@/lib/api";

type Shift = {
  jobId: number;
  title: string;
  venueArea: string;
  payRupeesPerHour: number;
  nextStart: string;
};

/** Worker home: what is open right now, then how to get it. */
export default function WorkerHomePage() {
  const [shifts, setShifts] = useState<Shift[] | null>(null);

  useEffect(() => {
    apiFetch<{ items: Shift[] }>("/jobs/feed?limit=3")
      .then((page) => setShifts(page.items))
      .catch(() => setShifts([]));
  }, []);

  return (
    <div className="min-h-dvh bg-surface pb-24 md:pb-12">
      <WorkerHeader title="Workforce Jobs" />

      <main className="mx-auto w-full max-w-md px-4 pt-8 md:grid md:max-w-5xl md:grid-cols-2 md:gap-12 md:px-6 md:pt-14">
        <div>
        <h1 className="text-balance text-4xl font-bold leading-[1.1] tracking-tight text-ink">
          Pick a shift. Show up. Get paid.
        </h1>
        <p className="mt-3 text-ink-muted">Paid work in Ahmedabad. Free to join, and the hourly pay is shown first.</p>
        <div className="mt-5 flex gap-2.5">
          <a href="/work/jobs" className={buttonVariants({ variant: "action", size: "lg", className: "flex-1" })}>
            Find a shift
          </a>
          <a href="/work/sign-in" className={buttonVariants({ variant: "outline", size: "lg" })}>
            Sign in
          </a>
        </div>

        <p className="mt-8 hidden border-t border-stroke pt-5 text-sm leading-relaxed text-ink-muted md:block">
          After you sign up, our team calls you to check your number. At the venue you check in with a
          6-digit code, and your pay is recorded once your supervisor approves the shift.
        </p>
        </div>

        <section className="mt-10 space-y-3 md:mt-0">
          <h2 className="font-semibold text-ink">Open now</h2>
          {shifts === null ? (
            <SlipSkeletons count={2} />
          ) : shifts.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-stroke p-5 text-sm text-ink-muted">
              Nothing is open this minute. New shifts are added through the day.
            </p>
          ) : (
            shifts.map((shift) => (
              <DutySlip
                key={shift.jobId}
                href={`/work/jobs/${shift.jobId}`}
                startsAt={shift.nextStart}
                title={shift.title}
                lines={[shift.venueArea, `Starts ${startTime(shift.nextStart)}`]}
                stub={
                  <p className="text-lg font-bold tabular-nums text-ink">
                    {rupees(shift.payRupeesPerHour)}
                    <span className="text-sm font-normal text-ink-muted"> an hour</span>
                  </p>
                }
              />
            ))
          )}
        </section>

        <p className="mt-8 border-t border-stroke pt-5 text-sm leading-relaxed text-ink-muted md:hidden">
          After you sign up, our team calls you to check your number. At the venue you check in with a
          6-digit code, and your pay is recorded once your supervisor approves the shift.
        </p>
      </main>

      <WorkerBottomNav active="jobs" />
    </div>
  );
}
