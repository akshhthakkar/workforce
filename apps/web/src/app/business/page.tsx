"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@workforce/ui";
import { ApiError, apiFetch } from "@/lib/api";

type MyJob = {
  jobId: number;
  title: string;
  status: string;
  venueArea: string;
  payRupeesPerHour: number;
  pendingApplications: number;
  shifts: Array<{ shiftId: number; startsAt: string; openSlots: number }>;
};

type Applicant = {
  applicationId: number;
  shiftId: number;
  startsAt: string;
  workerName: string;
  workerPhone: string;
};

type RosterEntry = {
  bookingId: number;
  shiftId: number;
  startsAt: string;
  status: string;
  workerName: string;
  workerPhone: string;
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

type DraftShift = { startsAt: string; endsAt: string; slotsTotal: string };

function emptyShift(): DraftShift {
  return { startsAt: "", endsAt: "", slotsTotal: "1" };
}

/**
 * The business portal (plan v2 Stage 2): post a job in three steps' spirit —
 * who/when/where then price — review applicants, and see the roster.
 */
export default function BusinessHomePage() {
  const [jobs, setJobs] = useState<MyJob[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [venueName, setVenueName] = useState("");
  const [venueArea, setVenueArea] = useState("");
  const [venueLat, setVenueLat] = useState("23.0225");
  const [venueLng, setVenueLng] = useState("72.5714");
  const [payRupeesPerHour, setPayRupeesPerHour] = useState("");
  const [shifts, setShifts] = useState<DraftShift[]>([emptyShift()]);
  const [busy, setBusy] = useState(false);

  const [applicantsFor, setApplicantsFor] = useState<number | null>(null);
  const [applicants, setApplicants] = useState<Applicant[] | null>(null);
  const [rosterFor, setRosterFor] = useState<number | null>(null);
  const [roster, setRoster] = useState<RosterEntry[] | null>(null);

  const loadJobs = useCallback(async () => {
    setError(null);
    try {
      const page = await apiFetch<{ items: MyJob[] }>("/jobs/mine");
      setJobs(page.items);
    } catch (caught) {
      if (caught instanceof ApiError && caught.problem.code === "PROFILE_INCOMPLETE") {
        window.location.assign("/business-onboarding");
        return;
      }
      setError(caught instanceof Error ? caught.message : "could not load your jobs");
      setJobs([]);
    }
  }, []);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  async function postJob(): Promise<void> {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiFetch("/jobs", {
        method: "POST",
        body: {
          title,
          description,
          venueName,
          venueArea,
          venueLat: Number(venueLat),
          venueLng: Number(venueLng),
          payRupeesPerHour: Number(payRupeesPerHour),
          shifts: shifts.map((shift) => ({
            startsAt: new Date(shift.startsAt).toISOString(),
            endsAt: new Date(shift.endsAt).toISOString(),
            slotsTotal: Number(shift.slotsTotal),
          })),
        },
      });
      setMessage("Posted. Our team reviews listings before they go live.");
      setTitle("");
      setDescription("");
      setShifts([emptyShift()]);
      await loadJobs();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.problem.detail ?? caught.problem.title);
      } else {
        setError(caught instanceof Error ? caught.message : "could not post the job");
      }
    } finally {
      setBusy(false);
    }
  }

  async function openApplicants(jobId: number): Promise<void> {
    setApplicantsFor(jobId);
    setRosterFor(null);
    setRoster(null);
    setApplicants(null);
    try {
      const page = await apiFetch<{ items: Applicant[] }>(`/jobs/${jobId}/applications`);
      setApplicants(page.items);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "could not load applicants");
      setApplicants([]);
    }
  }

  async function decide(applicationId: number, approve: boolean): Promise<void> {
    setError(null);
    try {
      await apiFetch(`/applications/${applicationId}/decision`, {
        method: "POST",
        body: { approve },
      });
      if (applicantsFor !== null) {
        await openApplicants(applicantsFor);
      }
      await loadJobs();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.problem.detail ?? caught.problem.title);
      } else {
        setError(caught instanceof Error ? caught.message : "could not record the decision");
      }
    }
  }

  async function openRoster(jobId: number): Promise<void> {
    setRosterFor(jobId);
    setApplicantsFor(null);
    setApplicants(null);
    setRoster(null);
    try {
      const page = await apiFetch<{ items: RosterEntry[] }>(`/jobs/${jobId}/roster`);
      setRoster(page.items);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "could not load the roster");
      setRoster([]);
    }
  }

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Post a job</h1>
        <a href="/" className="text-sm text-ink-muted">
          ← Home
        </a>
      </div>

      <form
        className="mt-6 flex flex-col gap-4 rounded-xl border border-brand/15 bg-white p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void postJob();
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
        </div>

        <div>
          <p className="text-sm font-medium">Shifts</p>
          <div className="mt-2 flex flex-col gap-2">
            {shifts.map((shift, index) => (
              <div key={index} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <input
                  required
                  type="datetime-local"
                  className="h-11 rounded-lg border border-brand/20 px-3 text-sm"
                  value={shift.startsAt}
                  onChange={(event) =>
                    setShifts((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, startsAt: event.target.value } : item,
                      ),
                    )
                  }
                />
                <input
                  required
                  type="datetime-local"
                  className="h-11 rounded-lg border border-brand/20 px-3 text-sm"
                  value={shift.endsAt}
                  onChange={(event) =>
                    setShifts((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, endsAt: event.target.value } : item,
                      ),
                    )
                  }
                />
                <input
                  required
                  type="number"
                  min={1}
                  className="h-11 rounded-lg border border-brand/20 px-3 text-sm"
                  value={shift.slotsTotal}
                  onChange={(event) =>
                    setShifts((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index ? { ...item, slotsTotal: event.target.value } : item,
                      ),
                    )
                  }
                />
              </div>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="mt-2"
            onClick={() => setShifts((current) => [...current, emptyShift()])}
          >
            + Add another shift
          </Button>
        </div>

        <Button type="submit" variant="action" disabled={busy}>
          {busy ? "Posting…" : "Post job for review"}
        </Button>
      </form>

      {message !== null ? <p className="mt-4 text-sm text-brand">{message}</p> : null}
      {error !== null ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <div className="mt-6 rounded-xl border border-brand/15 bg-surface p-4">
        <h2 className="font-semibold text-brand">Prefer we handle it?</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Tell us what you need and our team finds, schedules and replaces the workers for you.
        </p>
        <a href="/business/staffing" className="mt-3 inline-block">
          <Button variant="outline" size="sm">Let us arrange it</Button>
        </a>
      </div>

      <h2 className="mt-10 text-xl font-bold">My jobs</h2>
      {jobs === null ? (
        <p className="mt-4 text-sm text-ink-muted">Loading…</p>
      ) : jobs.length === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">Nothing posted yet.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {jobs.map((job) => (
            <li key={job.jobId} className="rounded-xl border border-brand/15 bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="font-semibold">{job.title}</p>
                  <p className="text-sm text-ink-muted">
                    {job.venueArea} · ₹{job.payRupeesPerHour}/hr
                  </p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    job.status === "APPROVED"
                      ? "bg-green-100 text-green-800"
                      : job.status === "REJECTED"
                        ? "bg-red-100 text-red-800"
                        : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {job.status === "APPROVED" ? "live" : job.status.toLowerCase()}
                </span>
              </div>
              <p className="mt-2 text-sm text-ink-muted">
                {job.shifts.length} shift{job.shifts.length > 1 ? "s" : ""} ·{" "}
                {job.shifts
                  .slice(0, 2)
                  .map((shift) => formatWhen(shift.startsAt))
                  .join(", ")}
                {job.shifts.length > 2 ? " …" : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => void openApplicants(job.jobId)}>
                  Applicants ({job.pendingApplications})
                </Button>
                <Button size="sm" variant="ghost" onClick={() => void openRoster(job.jobId)}>
                  Roster
                </Button>
                <a
                  href="/business/bills"
                  className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-brand hover:bg-brand/5"
                >
                  Bills
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}

      {applicantsFor !== null && applicants !== null ? (
        <div className="mt-4 rounded-xl border border-brand/15 bg-white p-4">
          <h3 className="font-semibold">Pending applicants</h3>
          {applicants.length === 0 ? (
            <p className="mt-2 text-sm text-ink-muted">No pending applications.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {applicants.map((applicant) => (
                <li key={applicant.applicationId} className="text-sm">
                  <p className="font-medium">
                    {applicant.workerName} · {formatWhen(applicant.startsAt)}
                  </p>
                  <p className="text-ink-muted">{applicant.workerPhone}</p>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" variant="action" onClick={() => void decide(applicant.applicationId, true)}>
                      Approve
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => void decide(applicant.applicationId, false)}>
                      Reject
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {rosterFor !== null && roster !== null ? (
        <div className="mt-4 rounded-xl border border-brand/15 bg-white p-4">
          <h3 className="font-semibold">Roster</h3>
          {roster.length === 0 ? (
            <p className="mt-2 text-sm text-ink-muted">No confirmed bookings yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-1 text-sm">
              {roster.map((entry) => (
                <li key={entry.bookingId}>
                  <span className="font-medium">{entry.workerName}</span> ·{" "}
                  {formatWhen(entry.startsAt)} ·{" "}
                  <a className="text-brand underline" href={`tel:${entry.workerPhone}`}>
                    {entry.workerPhone}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </main>
  );
}
