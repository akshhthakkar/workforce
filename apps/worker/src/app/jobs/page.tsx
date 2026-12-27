"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Badge, Button, Card, CardContent, EmptyState, Input, Select } from "@workforce/ui";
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

  return (
    <div className="min-h-dvh bg-surface pb-24">
      <WorkerHeader title="Jobs near you" />

      <main className="mx-auto w-full max-w-md space-y-4 px-4 pt-5">
        <Card>
          <CardContent className="space-y-3 p-3.5">
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="date"
                aria-label="From date"
                className="h-9 text-xs"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
              />
              <Select
                aria-label="Distance"
                className="h-9 text-xs"
                value={withinMeters}
                disabled={coords === null}
                onChange={(event) => setWithinMeters(Number(event.target.value))}
              >
                {DISTANCE_CHOICES.map((meters) => (
                  <option key={meters} value={meters}>
                    Within {(meters / 1000).toFixed(0)} km
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                size="xs"
                variant={coords !== null ? "subtle" : "outline"}
                onClick={enableLocation}
              >
                {coords !== null ? "Location on" : "Use my location"}
              </Button>
              {coords !== null || from.length > 0 ? (
                <button
                  type="button"
                  className="text-xs font-medium text-ink-muted hover:text-brand hover:underline"
                  onClick={() => {
                    setCoords(null);
                    setFrom("");
                    setGeoNote(null);
                  }}
                >
                  Reset filters
                </button>
              ) : null}
            </div>
            {geoNote !== null ? <p className="text-xs text-ink-muted">{geoNote}</p> : null}
          </CardContent>
        </Card>

        {error !== null ? <Alert variant="danger">{error}</Alert> : null}

        {page === null && error !== null ? (
          <button
            type="button"
            onClick={() => void load()}
            className="h-11 rounded-lg border border-stroke bg-card font-semibold text-ink transition-colors hover:border-brand/40 hover:text-brand"
          >
            Try again
          </button>
        ) : page === null ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-ink-muted">
              Loading jobs…
            </CardContent>
          </Card>
        ) : page.items.length === 0 ? (
          <EmptyState
            title="No open shifts right now"
            description={
              coords !== null
                ? "Try a wider distance radius or check back soon."
                : "Check back soon for new shifts."
            }
          />
        ) : (
          <div className="space-y-3">
            {page.items.map((job) => (
              <a key={job.jobId} href={`/work/jobs/${job.jobId}`} className="block">
                <Card className="transition-all hover:border-brand/40 hover:shadow-sm">
                  <CardContent className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-ink">{job.title}</p>
                      <Badge variant="brand">₹{job.payRupeesPerHour}/hr</Badge>
                    </div>
                    <p className="text-sm text-ink-muted">{job.venueArea}</p>
                    <div className="flex items-center justify-between pt-1 text-xs text-ink-muted">
                      <span>{formatWhen(job.nextStart)}</span>
                      <Badge variant="success" dot>
                        {job.openSlots} open
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              </a>
            ))}
          </div>
        )}
      </main>

      <WorkerBottomNav active="jobs" />
    </div>
  );
}
