"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type TodayData = {
  openIssues: {
    disputes: Array<{
      disputeId: number;
      bookingId: number;
      jobTitle: string;
      reason: string;
      createdAt: string;
    }>;
    incidents: Array<{
      incidentId: number;
      kind: string;
      description: string;
      status: string;
      createdAt: string;
    }>;
  };
  pilotTargets: {
    fillRatePercent: number;
    attendanceRatePercent: number;
    repeatBookingPercent: number;
    totalShifts: number;
    totalBookings: number;
    openDisputes: number;
    openIncidents: number;
    targets: Record<
      string,
      { current: number; target: number; met: boolean }
    >;
  };
};

/** The ops "Today" queue (plan v2): one place for checks, orders, payments, issues. */
export default function OpsTodayPage() {
  const [data, setData] = useState<TodayData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [issues, targets] = await Promise.all([
        apiFetch<TodayData["openIssues"]>("/ops/support/open"),
        apiFetch<TodayData["pilotTargets"]>("/ops/reports/pilot-targets"),
      ]);
      setData({ openIssues: issues, pilotTargets: targets });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "could not load the ops queue");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <h1 className="text-xl font-bold">Today</h1>
      <p className="mt-1 text-sm text-ink-muted">
        One queue for issues and the pilot's live numbers.
      </p>

      {error !== null ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {data === null ? (
        <p className="mt-8 text-sm text-ink-muted">Loading…</p>
      ) : (
        <div className="mt-6 flex flex-col gap-6">
          <section className="rounded-xl border border-brand/15 bg-white p-4">
            <h2 className="font-semibold text-brand">Pilot targets</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Object.entries(data.pilotTargets.targets).map(([name, target]) => (
                <div key={name} className="text-sm">
                  <p className="text-ink-muted capitalize">{name.replace(/([A-Z])/g, " $1")}</p>
                  <p
                    className={`mt-1 font-bold ${
                      target.met ? "text-green-700" : "text-amber-700"
                    }`}
                  >
                    {target.current}% / {target.target}%
                  </p>
                  <p className={`text-xs ${target.met ? "text-green-600" : "text-amber-600"}`}>
                    {target.met ? "✓ met" : "below target"}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-4 text-sm text-ink-muted">
              <span>{data.pilotTargets.totalShifts} shifts</span>
              <span>{data.pilotTargets.totalBookings} bookings</span>
              <span>{data.pilotTargets.openDisputes} open disputes</span>
              <span>{data.pilotTargets.openIncidents} open incidents</span>
            </div>
          </section>

          {data.openIssues.disputes.length > 0 ? (
            <section className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <h2 className="font-semibold text-amber-800">Open disputes ({data.openIssues.disputes.length})</h2>
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                {data.openIssues.disputes.map((dispute) => (
                  <li key={dispute.disputeId} className="rounded-lg bg-white p-3">
                    <p className="font-medium">{dispute.jobTitle}</p>
                    <p className="text-ink-muted">{dispute.reason}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {data.openIssues.incidents.length > 0 ? (
            <section className="rounded-xl border border-red-200 bg-red-50 p-4">
              <h2 className="font-semibold text-red-800">Open incidents ({data.openIssues.incidents.length})</h2>
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                {data.openIssues.incidents.map((incident) => (
                  <li key={incident.incidentId} className="rounded-lg bg-white p-3">
                    <p className="font-medium capitalize">{incident.kind.toLowerCase()}</p>
                    <p className="text-ink-muted">{incident.description}</p>
                    <span className="mt-1 inline-block rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-800">
                      {incident.status}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {data.openIssues.disputes.length === 0 && data.openIssues.incidents.length === 0 ? (
            <section className="rounded-xl border border-green-200 bg-green-50 p-4">
              <p className="text-sm text-green-800">No open issues. The pilot is clean.</p>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
