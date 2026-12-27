"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  StatCard,
} from "@workforce/ui";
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
    targets: Record<string, { current: number; target: number; met: boolean }>;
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
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Today"
        description="Live pilot targets and open issues across shifts, disputes, and incidents."
        actions={
          <Button variant="outline" size="sm" onClick={() => void load()}>
            Refresh
          </Button>
        }
      />

      {error !== null ? <Alert variant="danger">{error}</Alert> : null}

      {data === null ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-ink-muted">
            Loading today&apos;s queue…
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Shifts" value={data.pilotTargets.totalShifts} />
            <StatCard label="Total Bookings" value={data.pilotTargets.totalBookings} />
            <StatCard
              label="Open Disputes"
              value={data.pilotTargets.openDisputes}
              badge={
                <Badge variant={data.pilotTargets.openDisputes > 0 ? "warning" : "success"} dot>
                  {data.pilotTargets.openDisputes > 0 ? "Needs review" : "Clear"}
                </Badge>
              }
            />
            <StatCard
              label="Open Incidents"
              value={data.pilotTargets.openIncidents}
              badge={
                <Badge variant={data.pilotTargets.openIncidents > 0 ? "danger" : "success"} dot>
                  {data.pilotTargets.openIncidents > 0 ? "Attention" : "Clear"}
                </Badge>
              }
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Pilot targets</CardTitle>
              <CardDescription>Live performance against Ahmedabad pilot benchmarks.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-3">
                {Object.entries(data.pilotTargets.targets).map(([name, target]) => (
                  <div
                    key={name}
                    className="rounded-lg border border-stroke bg-surface/60 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                        {name.replace(/([A-Z])/g, " $1")}
                      </p>
                      <Badge variant={target.met ? "success" : "warning"}>
                        {target.met ? "Met" : "Below"}
                      </Badge>
                    </div>
                    <p className="mt-2 text-2xl font-bold text-ink tabular-nums">
                      {target.current}%{" "}
                      <span className="text-sm font-normal text-ink-muted">
                        / {target.target}%
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {data.openIssues.disputes.length > 0 ? (
            <Card className="border-warning/30">
              <CardHeader className="bg-warning-soft/40">
                <CardTitle>Open disputes ({data.openIssues.disputes.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-stroke">
                  {data.openIssues.disputes.map((dispute) => (
                    <li key={dispute.disputeId} className="py-3 first:pt-0 last:pb-0 text-sm">
                      <p className="font-semibold text-ink">{dispute.jobTitle}</p>
                      <p className="mt-0.5 text-ink-muted">{dispute.reason}</p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}

          {data.openIssues.incidents.length > 0 ? (
            <Card className="border-danger/30">
              <CardHeader className="bg-danger-soft/40">
                <CardTitle>Open incidents ({data.openIssues.incidents.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-stroke">
                  {data.openIssues.incidents.map((incident) => (
                    <li
                      key={incident.incidentId}
                      className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-0 last:pb-0 text-sm"
                    >
                      <div>
                        <p className="font-semibold capitalize text-ink">
                          {incident.kind.toLowerCase()}
                        </p>
                        <p className="mt-0.5 text-ink-muted">{incident.description}</p>
                      </div>
                      <Badge variant="danger">{incident.status}</Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ) : null}

          {data.openIssues.disputes.length === 0 && data.openIssues.incidents.length === 0 ? (
            <Alert variant="success">No open issues. The pilot is clean.</Alert>
          ) : null}
        </div>
      )}
    </div>
  );
}
