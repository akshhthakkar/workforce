"use client";

import { useState } from "react";
import { Badge } from "@workforce/ui";

type Scenario = {
  id: string;
  label: string;
  time: string;
  title: string;
  area: string;
  hours: number;
  rate: number;
  workers: Array<{ name: string; meta: string; code: string; status: "Checked in" | "Confirmed" }>;
};

const SCENARIOS: Scenario[] = [
  {
    id: "banquet",
    label: "Banquet",
    time: "Tonight · 6:00 PM – 11:00 PM",
    title: "Banquet Servers",
    area: "Sindhu Bhavan Rd",
    hours: 5,
    rate: 140,
    workers: [
      { name: "Rohan Patel", meta: "Phone verified · Gujarati, Hindi", code: "482 910", status: "Confirmed" },
      { name: "Kiran Solanki", meta: "Phone verified · Gujarati, English", code: "739 104", status: "Checked in" },
    ],
  },
  {
    id: "event",
    label: "Event",
    time: "Tomorrow · 9:00 AM – 5:00 PM",
    title: "Registration & Ushers",
    area: "SG Highway",
    hours: 8,
    rate: 150,
    workers: [
      { name: "Meera Parmar", meta: "Phone verified · Gujarati, English", code: "614 285", status: "Checked in" },
      { name: "Devang Shah", meta: "Phone verified · Gujarati, Hindi", code: "905 331", status: "Confirmed" },
    ],
  },
  {
    id: "retail",
    label: "Retail",
    time: "Sat · 11:00 AM – 7:00 PM",
    title: "Floor Sales Helpers",
    area: "CG Road",
    hours: 8,
    rate: 130,
    workers: [
      { name: "Harshil Chauhan", meta: "Phone verified · Gujarati, Hindi", code: "218 490", status: "Confirmed" },
      { name: "Nisha Jadeja", meta: "Phone verified · Gujarati, English", code: "552 817", status: "Checked in" },
    ],
  },
];

export function HeroPreview() {
  const [scenarioId, setScenarioId] = useState<string>("banquet");
  const [perspective, setPerspective] = useState<"business" | "worker">("business");

  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0]!;
  const workerPay = scenario.hours * scenario.rate;
  const serviceFee = Math.round(workerPay * 0.2);
  const total = workerPay + serviceFee;

  return (
    <div className="rounded-2xl border border-stroke bg-card p-5 shadow-sm">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stroke pb-3.5">
        <div className="flex flex-wrap gap-1">
          {SCENARIOS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setScenarioId(item.id)}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                scenario.id === item.id
                  ? "bg-brand text-white"
                  : "bg-surface text-ink-muted hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-lg border border-stroke bg-surface p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setPerspective("business")}
            className={`cursor-pointer rounded-md px-2 py-1 transition-colors ${
              perspective === "business" ? "bg-card text-ink shadow-2xs" : "text-ink-muted"
            }`}
          >
            Business view
          </button>
          <button
            type="button"
            onClick={() => setPerspective("worker")}
            className={`cursor-pointer rounded-md px-2 py-1 transition-colors ${
              perspective === "worker" ? "bg-card text-ink shadow-2xs" : "text-ink-muted"
            }`}
          >
            Worker view
          </button>
        </div>
      </div>

      {/* Shift header */}
      <div className="mt-4 flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            {scenario.time}
          </p>
          <p className="mt-0.5 text-base font-bold text-ink">
            {scenario.title} · {scenario.area}
          </p>
        </div>
        <Badge variant="success" dot>
          Live
        </Badge>
      </div>

      {perspective === "business" ? (
        <>
          <div className="mt-4 space-y-2.5">
            {scenario.workers.map((worker) => (
              <div
                key={worker.name}
                className="flex items-center justify-between rounded-xl border border-stroke bg-surface/70 px-3.5 py-2.5 text-sm"
              >
                <div>
                  <p className="font-semibold text-ink">{worker.name}</p>
                  <p className="text-xs text-ink-muted">{worker.meta}</p>
                </div>
                {worker.status === "Checked in" ? (
                  <Badge variant="info">Checked in</Badge>
                ) : (
                  <span className="rounded-md bg-brand-soft px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-brand">
                    {worker.code}
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl bg-surface-muted/80 p-3.5 text-xs">
            <div className="flex items-center justify-between text-ink-muted">
              <span>
                Worker pay ({scenario.hours} hrs × ₹{scenario.rate})
              </span>
              <span className="font-semibold text-ink tabular-nums">₹{workerPay}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-ink-muted">
              <span>Service fee (20%)</span>
              <span className="font-semibold text-ink tabular-nums">₹{serviceFee}</span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-stroke pt-2 font-semibold text-ink">
              <span>Total per worker</span>
              <span className="tabular-nums text-brand">₹{total}</span>
            </div>
          </div>
        </>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="rounded-xl border border-stroke bg-surface/70 p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium text-ink-muted">Hourly rate</span>
              <span className="text-lg font-bold text-brand tabular-nums">
                ₹{scenario.rate}/hr
              </span>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-xs font-medium text-ink-muted">
                Estimated shift payout ({scenario.hours} hrs)
              </span>
              <span className="text-base font-bold text-ink tabular-nums">₹{workerPay}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge variant="success">₹0 platform fee</Badge>
              <Badge variant="brand">Paid within 24h</Badge>
            </div>
          </div>

          <div className="rounded-xl border border-dashed border-brand/30 bg-brand-soft/40 p-3.5 text-xs text-ink-muted">
            <span className="font-semibold text-brand">On arrival:</span> Ask your supervisor for
            the 6-digit check-in code (e.g.{" "}
            <code className="font-mono font-semibold text-ink">
              {scenario.workers[0]?.code}
            </code>
            ) to start your verified shift timer.
          </div>
        </div>
      )}
    </div>
  );
}
