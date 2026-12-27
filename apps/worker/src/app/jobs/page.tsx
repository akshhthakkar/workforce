"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

function formatWhen(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** The worker job feed: date and distance filters up front, debounced 300 ms. */
export default function JobsPage() {
  const [page, setPage] = useState<FeedPage | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [from, setFrom] = useState("");
  const [withinMeters, setWithinMeters] = useState<number>(10_000);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoNote, setGeoNote] = useState<string | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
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
      const result = await apiFetch<FeedPage>(`/jobs/feed?${params.toString()}`);
      setPage(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "could not load jobs");
    }
  }, [from, withinMeters, coords]);

  useEffect(() => {
    // 300 ms debounce per the plan: typing and filter changes fetch once.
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

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md px-4 pb-24 pt-6">
      <h1 className="text-2xl font-bold">Jobs near you</h1>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <input
          type="date"
          aria-label="From date"
          className="h-10 rounded-lg border border-brand/20 bg-white px-2 text-sm"
          value={from}
          onChange={(event) => setFrom(event.target.value)}
        />
        <select
          aria-label="Distance"
          className="h-10 rounded-lg border border-brand/20 bg-white px-2 text-sm disabled:opacity-50"
          value={withinMeters}
          disabled={coords === null}
          onChange={(event) => setWithinMeters(Number(event.target.value))}
        >
          {DISTANCE_CHOICES.map((meters) => (
            <option key={meters} value={meters}>
              within {(meters / 1000).toFixed(0)} km
            </option>
          ))}
        </select>
        <button
          type="button"
          className={`h-10 rounded-lg px-3 text-sm font-medium ${
            coords !== null ? "bg-brand/10 text-brand" : "border border-brand text-brand"
          }`}
          onClick={enableLocation}
        >
          {coords !== null ? "📍 On" : "Use my location"}
        </button>
        {(coords !== null || from.length > 0) && (
          <button
            type="button"
            className="text-sm text-ink-muted underline"
            onClick={() => {
              setCoords(null);
              setFrom("");
              setGeoNote(null);
            }}
          >
            Reset
          </button>
        )}
      </div>
      {geoNote !== null ? <p className="mt-2 text-xs text-ink-muted">{geoNote}</p> : null}

      {error !== null ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {page === null ? (
        <p className="mt-8 text-sm text-ink-muted">Loading…</p>
      ) : page.items.length === 0 ? (
        <div className="mt-8 rounded-xl border border-brand/15 bg-white p-4 text-sm text-ink-muted">
          No open shifts{coords !== null ? " within this distance" : ""} right now. Try a wider
          radius or check back soon.
        </div>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {page.items.map((job) => (
            <li key={job.jobId}>
              <a
                href={`/work/jobs/${job.jobId}`}
                className="block rounded-xl border border-brand/15 bg-white p-4 transition-colors hover:border-brand/40"
              >
                <p className="font-semibold">{job.title}</p>
                <p className="mt-1 text-sm text-ink-muted">{job.venueArea}</p>
                <div className="mt-2 flex flex-wrap gap-x-4 text-sm">
                  <span className="font-medium text-brand">₹{job.payRupeesPerHour}/hr</span>
                  <span className="text-ink-muted">{formatWhen(job.nextStart)}</span>
                  <span className="text-ink-muted">{job.openSlots} open</span>
                </div>
              </a>
            </li>
          ))}
        </ul>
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
