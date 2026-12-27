"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  StatCard,
  Textarea,
} from "@workforce/ui";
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
  checkInCode?: string | null;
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

function jobBadgeVariant(status: string): "success" | "danger" | "warning" {
  if (status === "APPROVED") return "success";
  if (status === "REJECTED") return "danger";
  return "warning";
}

/**
 * The business portal (plan v2 Stage 2): post a job, review applicants,
 * and inspect the confirmed roster.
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
      if (caught instanceof ApiError && ["UNAUTHENTICATED", "INVALID_TOKEN"].includes(caught.problem.code ?? "")) {
        window.location.assign("/sign-in");
        return;
      }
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

  const liveCount = jobs?.filter((j) => j.status === "APPROVED").length ?? 0;
  const pendingApplicantsCount =
    jobs?.reduce((sum, j) => sum + j.pendingApplications, 0) ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Business Portal"
        title="Shifts & Applicants"
        description="Post shifts, review verified applicants, and track your confirmed roster."
        actions={
          <a href="/business/staffing" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Managed Staffing
          </a>
        }
      />

      <div className="grid grid-cols-3 gap-2 sm:gap-4 [&>*]:p-3 sm:[&>*]:p-5">
        <StatCard label="Posted Jobs" value={jobs?.length ?? "—"} hint="All-time listings" />
        <StatCard
          label="Live Listings"
          value={jobs ? liveCount : "—"}
          badge={<Badge variant="success" dot>Active</Badge>}
        />
        <StatCard
          label="Pending Applicants"
          value={jobs ? pendingApplicantsCount : "—"}
          hint="Awaiting your decision"
        />
      </div>

      {message !== null ? <Alert variant="success">{message}</Alert> : null}
      {error !== null ? <Alert variant="danger">{error}</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Post a new job</CardTitle>
              <CardDescription>
                Listings are reviewed by our team before going live to workers.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void postJob();
                }}
              >
                <FormField label="What do you need?" htmlFor="title">
                  <Input
                    id="title"
                    required
                    minLength={4}
                    placeholder="6 banquet servers for a wedding"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                  />
                </FormField>

                <FormField label="Duties and expectations" htmlFor="description">
                  <Textarea
                    id="description"
                    required
                    minLength={10}
                    rows={3}
                    placeholder="Serving, refilling, guest guidance. Meals provided."
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                  />
                </FormField>

                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="Venue name" htmlFor="venue-name">
                    <Input
                      id="venue-name"
                      required
                      value={venueName}
                      onChange={(event) => setVenueName(event.target.value)}
                    />
                  </FormField>
                  <FormField label="Area" htmlFor="venue-area">
                    <Input
                      id="venue-area"
                      required
                      placeholder="Maninagar, Ahmedabad"
                      value={venueArea}
                      onChange={(event) => setVenueArea(event.target.value)}
                    />
                  </FormField>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <FormField label="Latitude" htmlFor="venue-lat">
                    <Input
                      id="venue-lat"
                      required
                      inputMode="decimal"
                      value={venueLat}
                      onChange={(event) => setVenueLat(event.target.value)}
                    />
                  </FormField>
                  <FormField label="Longitude" htmlFor="venue-lng">
                    <Input
                      id="venue-lng"
                      required
                      inputMode="decimal"
                      value={venueLng}
                      onChange={(event) => setVenueLng(event.target.value)}
                    />
                  </FormField>
                  <FormField label="Pay / hr (₹)" htmlFor="pay">
                    <Input
                      id="pay"
                      required
                      inputMode="numeric"
                      placeholder="120"
                      value={payRupeesPerHour}
                      onChange={(event) => setPayRupeesPerHour(event.target.value)}
                    />
                  </FormField>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-ink">Shifts</span>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => setShifts((current) => [...current, emptyShift()])}
                    >
                      + Add shift
                    </Button>
                  </div>
                  <div className="space-y-2">
                    {shifts.map((shift, index) => (
                      <div
                        key={index}
                        className="grid grid-cols-1 gap-2 rounded-lg border border-stroke bg-surface/60 p-2.5 sm:grid-cols-3"
                      >
                        <div>
                          <label className="sr-only" htmlFor={`shift-start-${index}`}>
                            Shift {index + 1} start time
                          </label>
                          <Input
                            id={`shift-start-${index}`}
                            required
                            type="datetime-local"
                            className="text-xs"
                            value={shift.startsAt}
                            onChange={(event) =>
                              setShifts((current) =>
                                current.map((item, itemIndex) =>
                                  itemIndex === index
                                    ? { ...item, startsAt: event.target.value }
                                    : item,
                                ),
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className="sr-only" htmlFor={`shift-end-${index}`}>
                            Shift {index + 1} end time
                          </label>
                          <Input
                            id={`shift-end-${index}`}
                            required
                            type="datetime-local"
                            className="text-xs"
                            value={shift.endsAt}
                            onChange={(event) =>
                              setShifts((current) =>
                                current.map((item, itemIndex) =>
                                  itemIndex === index
                                    ? { ...item, endsAt: event.target.value }
                                    : item,
                                ),
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className="sr-only" htmlFor={`shift-slots-${index}`}>
                            Shift {index + 1} worker slots
                          </label>
                          <Input
                            id={`shift-slots-${index}`}
                            required
                            type="number"
                            min={1}
                            placeholder="Slots"
                            value={shift.slotsTotal}
                            onChange={(event) =>
                              setShifts((current) =>
                                current.map((item, itemIndex) =>
                                  itemIndex === index
                                    ? { ...item, slotsTotal: event.target.value }
                                    : item,
                                ),
                              )
                            }
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <Button type="submit" variant="action" size="lg" className="w-full" disabled={busy}>
                  {busy ? "Posting…" : "Post job for review"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-7">
          <Card className="border-brand/20 bg-brand-soft/40">
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-brand">Prefer we handle it?</p>
                <p className="mt-0.5 text-sm text-ink-muted">
                  Tell us what you need and our team finds, schedules, and replaces workers for you.
                </p>
              </div>
              <a
                href="/business/staffing"
                className={buttonVariants({ variant: "primary", size: "sm", className: "shrink-0" })}
              >
                Let us arrange it
              </a>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <h2 className="text-base font-semibold text-ink">My jobs</h2>
            {jobs === null ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-ink-muted">
                  Loading jobs…
                </CardContent>
              </Card>
            ) : jobs.length === 0 ? (
              <EmptyState
                title="No jobs posted yet"
                description="Use the form on the left to post your first shift."
              />
            ) : (
              <div className="space-y-3">
                {jobs.map((job) => (
                  <Card key={job.jobId}>
                    <CardContent className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-ink">{job.title}</p>
                          <p className="mt-0.5 text-sm text-ink-muted">
                            {job.venueArea} · ₹{job.payRupeesPerHour}/hr
                          </p>
                        </div>
                        <Badge variant={jobBadgeVariant(job.status)} dot>
                          {job.status === "APPROVED" ? "Live" : job.status.toLowerCase()}
                        </Badge>
                      </div>

                      <p className="text-xs text-ink-muted">
                        {job.shifts.length} shift{job.shifts.length > 1 ? "s" : ""} ·{" "}
                        {job.shifts
                          .slice(0, 2)
                          .map((shift) => formatWhen(shift.startsAt))
                          .join(", ")}
                        {job.shifts.length > 2 ? " …" : ""}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          size="sm"
                          variant={applicantsFor === job.jobId ? "primary" : "outline"}
                          onClick={() => void openApplicants(job.jobId)}
                        >
                          Applicants ({job.pendingApplications})
                        </Button>
                        <Button
                          size="sm"
                          variant={rosterFor === job.jobId ? "primary" : "ghost"}
                          onClick={() => void openRoster(job.jobId)}
                        >
                          Roster
                        </Button>
                        <a
                          href="/business/bills"
                          className={buttonVariants({ size: "sm", variant: "ghost" })}
                        >
                          Bills
                        </a>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {applicantsFor !== null && applicants !== null ? (
            <Card>
              <CardHeader>
                <CardTitle>Pending applicants</CardTitle>
                <CardDescription>Job #{applicantsFor}</CardDescription>
              </CardHeader>
              <CardContent>
                {applicants.length === 0 ? (
                  <p className="text-sm text-ink-muted">No pending applications.</p>
                ) : (
                  <ul className="divide-y divide-stroke">
                    {applicants.map((applicant) => (
                      <li
                        key={applicant.applicationId}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="text-sm">
                          <p className="font-medium text-ink">
                            {applicant.workerName} · {formatWhen(applicant.startsAt)}
                          </p>
                          <p className="text-ink-muted">{applicant.workerPhone}</p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="action"
                            onClick={() => void decide(applicant.applicationId, true)}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void decide(applicant.applicationId, false)}
                          >
                            Reject
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ) : null}

          {rosterFor !== null && roster !== null ? (
            <Card>
              <CardHeader>
                <CardTitle>Confirmed roster</CardTitle>
                <CardDescription>Job #{rosterFor}</CardDescription>
              </CardHeader>
              <CardContent>
                {roster.length === 0 ? (
                  <p className="text-sm text-ink-muted">No confirmed bookings yet.</p>
                ) : (
                  <ul className="divide-y divide-stroke text-sm">
                    {roster.map((entry) => (
                      <li
                        key={entry.bookingId}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div>
                          <span className="font-medium text-ink">{entry.workerName}</span>
                          <span className="text-ink-muted"> · {formatWhen(entry.startsAt)}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          {entry.checkInCode ? (
                            <Badge variant="brand" className="font-mono">
                              Code: {entry.checkInCode}
                            </Badge>
                          ) : null}
                          <a
                            className="font-medium text-brand hover:underline"
                            href={`tel:${entry.workerPhone}`}
                          >
                            {entry.workerPhone}
                          </a>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
