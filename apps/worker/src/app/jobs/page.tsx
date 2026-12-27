"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Button, EmptyState } from "@workforce/ui";
import { DutySlip, SlipSkeletons, rupees, startTime } from "@/components/duty-slip";
import { WorkerBottomNav, WorkerHeader } from "@/components/worker-nav";
import { apiFetch } from "@/lib/api";

type FeedItem = {
  jobId: number;
  title: string;
  venueArea: string;
  payRupeesPerHour: number;
  nextStart: string;
  openSlots: number;
};

type FeedPage = { items: FeedItem[]; nextCursor: number | null; hasNextPage: boolean };

const DISTANCE_CHOICES = [5_000, 10_000, 25_000] as const;

/** Local calendar date, offset by whole days, as the date input formats it. */
function localDate(daysAhead: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

const chip = (selected: boolean): string =>
  `h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors ${
    selected ? "border-brand bg-brand text-white" : "border-stroke bg-card text-ink hover:border-brand/50"
  }`;

/** The worker job feed: date and distance filters up front, debounced 300 ms. */
export default function JobsPage() {
  const [page, setPage] = useState<FeedPage | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [from, setFrom] = useState("");
  const [withinMeters, setWithinMeters] = useState<number>(10_000);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoNote, setGeoNote] = useState<string | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "25" });
      if (from.length > 0) {
        params.set("from", new Date(`${from}T00:00:00Z`).toISOString());
      }
      if (coords !== null) {
        params.set("withinMeters", String(withinMeters));
        params.set("lat", String(coords.lat));
        params.set("lng", String(coords.lng));
      }
      const result = await apiFetch<FeedPage>(`/jobs/feed?${params.toString()}`, {
        signal: controller.signal,
      });
      setPage(result);
    } catch (caught) {
      if (caught instanceof Error && caught.name === "AbortError") {
        return;
      }
      setError(caught instanceof Error ? caught.message : "could not load jobs");
    }
  }, [from, withinMeters, coords]);

  useEffect(() => {
    if (debounce.current !== null) {
      clearTimeout(debounce.current);
    }
    debounce.current = setTimeout(() => {
      void load();
    }, 300);
    return () => {
      if (debounce.current !== null) {
        clearTimeout(debounce.current);
      }
      abortRef.current?.abort();
    };
  }, [load]);

  function enableLocation(): void {
    if (!("geolocation" in navigator)) {
      setGeoNote("Location is not available on this device.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
        setGeoNote("Showing jobs near you.");
      },
      () => {
        setGeoNote("Location permission denied — showing all jobs.");
        setCoords(null);
      },
      { timeout: 10_000 },
    );
  }

  const days = [
    { label: "Any day", value: "" },
    { label: "From tomorrow", value: localDate(1) },
    { label: "From next week", value: localDate(7) },
  ];

  return (
    <div className="min-h-dvh bg-surface pb-24 md:pb-12">
      <WorkerHeader title="Find a shift" />

      <main className="mx-auto w-full max-w-md px-4 pt-4 md:max-w-5xl md:px-6">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Filter by date">
          {days.map((day) => (
            <button key={day.label} type="button" aria-pressed={from === day.value} className={chip(from === day.value)} onClick={() => setFrom(day.value)}>
              {day.label}
            </button>
          ))}
          <button type="button" aria-pressed={coords !== null} className={chip(coords !== null)} onClick={coords === null ? enableLocation : () => { setCoords(null); setGeoNote(null); }}>
            Near me
          </button>
        </div>

        {coords !== null ? (
          <div className="mt-2 grid max-w-md grid-cols-3 gap-1 rounded-xl bg-surface-muted p-1" role="group" aria-label="Distance">
            {DISTANCE_CHOICES.map((meters) => (
              <button
                key={meters}
                type="button"
                aria-pressed={withinMeters === meters}
                onClick={() => setWithinMeters(meters)}
                className={`h-9 rounded-lg text-sm font-medium transition-colors ${withinMeters === meters ? "bg-card text-brand shadow-xs" : "text-ink-muted"}`}
              >
                {meters / 1000} km
              </button>
            ))}
          </div>
        ) : null}
        {geoNote !== null ? <p role="status" className="mt-2 text-sm text-ink-muted">{geoNote}</p> : null}

        <div className="mt-4 grid grid-cols-1 items-start gap-3 md:grid-cols-2 lg:grid-cols-3 [&>[role=alert]]:col-span-full [&>[role=status]]:col-span-full">
          {error !== null ? (
            <Alert variant="danger">
              <p>We couldn&apos;t load shifts. Check your connection and try again.</p>
              <Button size="sm" variant="outline" className="mt-2" onClick={() => void load()}>
                Try again
              </Button>
            </Alert>
          ) : null}

          {page === null ? (
            error === null ? <SlipSkeletons /> : null
          ) : page.items.length === 0 ? (
            <EmptyState
              title="No open shifts match"
              description={coords !== null ? "Widen the distance or pick another date." : "New shifts are added through the day."}
            />
          ) : (
            page.items.map((job) => (
              <DutySlip
                key={job.jobId}
                href={`/work/jobs/${job.jobId}`}
                startsAt={job.nextStart}
                title={job.title}
                lines={[job.venueArea, `Starts ${startTime(job.nextStart)}`]}
                stub={
                  <div className="flex items-baseline justify-between">
                    <p className="text-lg font-bold tabular-nums text-ink">
                      {rupees(job.payRupeesPerHour)}
                      <span className="text-sm font-normal text-ink-muted"> an hour</span>
                    </p>
                    <p className="text-sm font-medium text-success">
                      {job.openSlots} {job.openSlots === 1 ? "place" : "places"} left
                    </p>
                  </div>
                }
              />
            ))
          )}
        </div>
      </main>

      <WorkerBottomNav active="jobs" />
    </div>
  );
}
