"use client";

import { useState } from "react";
import { Badge } from "@workforce/ui";

export function PricingCalculator() {
  const [workers, setWorkers] = useState(6);
  const [hours, setHours] = useState(5);
  const [hourlyRate, setHourlyRate] = useState(140);

  const workerPayTotal = workers * hours * hourlyRate;
  const serviceFee = Math.round(workerPayTotal * 0.2);
  const gstOnFee = Math.round(serviceFee * 0.18);
  const grandTotal = workerPayTotal + serviceFee + gstOnFee;
  const perWorkerTakeHome = hours * hourlyRate;

  return (
    <div className="grid gap-6 rounded-2xl border border-stroke bg-card p-6 sm:p-8 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-7">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-ink">Estimate your shift cost</p>
            <p className="text-xs text-ink-muted">
              Adjust headcount, duration, and hourly rate to preview the exact invoice.
            </p>
          </div>
          <Badge variant="neutral">Live estimate</Badge>
        </div>

        <div className="space-y-4 pt-1">
          <div>
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="calc-workers" className="font-medium text-ink">
                Workers needed
              </label>
              <span className="font-mono font-bold text-brand tabular-nums">{workers}</span>
            </div>
            <input
              id="calc-workers"
              type="range"
              min={1}
              max={30}
              value={workers}
              onChange={(e) => setWorkers(Number(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer accent-[#1E2A78]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="calc-hours" className="font-medium text-ink">
                Shift duration
              </label>
              <span className="font-mono font-bold text-brand tabular-nums">{hours} hrs</span>
            </div>
            <input
              id="calc-hours"
              type="range"
              min={3}
              max={12}
              value={hours}
              onChange={(e) => setHours(Number(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer accent-[#1E2A78]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="calc-rate" className="font-medium text-ink">
                Hourly pay per worker
              </label>
              <span className="font-mono font-bold text-brand tabular-nums">
                ₹{hourlyRate}/hr
              </span>
            </div>
            <input
              id="calc-rate"
              type="range"
              min={120}
              max={300}
              step={10}
              value={hourlyRate}
              onChange={(e) => setHourlyRate(Number(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer accent-[#1E2A78]"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-xl border border-stroke bg-surface p-5 lg:col-span-5">
        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">
              Worker pay ({workers} × {hours}h × ₹{hourlyRate})
            </span>
            <span className="font-semibold text-ink tabular-nums">
              ₹{workerPayTotal.toLocaleString("en-IN")}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">Service fee (20%)</span>
            <span className="font-semibold text-ink tabular-nums">
              ₹{serviceFee.toLocaleString("en-IN")}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-ink-muted">GST on service fee (18%)</span>
            <span className="font-semibold text-ink tabular-nums">
              ₹{gstOnFee.toLocaleString("en-IN")}
            </span>
          </div>
          <div className="flex items-baseline justify-between border-t border-stroke pt-3">
            <span className="font-bold text-ink">Total business bill</span>
            <span className="text-2xl font-bold text-brand tabular-nums">
              ₹{grandTotal.toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        <p className="mt-4 rounded-lg bg-card px-3 py-2 text-xs text-ink-muted">
          Each worker receives{" "}
          <span className="font-semibold text-ink tabular-nums">
            ₹{perWorkerTakeHome.toLocaleString("en-IN")}
          </span>{" "}
          with <span className="font-semibold text-success">₹0 deducted</span>.
        </p>
      </div>
    </div>
  );
}
