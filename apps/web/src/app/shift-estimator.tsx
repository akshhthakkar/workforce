"use client";

import { useState } from "react";

/** Mirrors FEE_NUMERATOR / FEE_DENOMINATOR in the API's payments service. */
const SERVICE_FEE_RATE = 0.2;

const rupees = (value: number): string => `₹${Math.round(value).toLocaleString("en-IN")}`;

function Slider({
  id,
  label,
  value,
  display,
  min,
  max,
  step = 1,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <label htmlFor={id} className="text-ink-muted">
          {label}
        </label>
        <span className="font-semibold tabular-nums text-ink">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-2 h-6 w-full cursor-pointer accent-brand"
      />
    </div>
  );
}

/** What a shift costs, worked out as the visitor moves the controls. */
export function ShiftEstimator() {
  const [workers, setWorkers] = useState(6);
  const [hours, setHours] = useState(5);
  const [rate, setRate] = useState(140);

  const pay = workers * hours * rate;
  const fee = pay * SERVICE_FEE_RATE;

  return (
    <div className="rounded-2xl border border-stroke bg-card p-6 shadow-lg shadow-brand/5">
      <h2 className="text-lg font-bold text-ink">Price your shift</h2>

      <div className="mt-5 space-y-4">
        <Slider id="est-workers" label="People needed" value={workers} display={String(workers)} min={1} max={50} onChange={setWorkers} />
        <Slider id="est-hours" label="Hours each" value={hours} display={`${hours} h`} min={2} max={12} onChange={setHours} />
        <Slider id="est-rate" label="Pay per hour" value={rate} display={rupees(rate)} min={100} max={400} step={10} onChange={setRate} />
      </div>

      <dl className="mt-6 space-y-2 border-t border-dashed border-stroke pt-4 text-sm">
        <div className="flex justify-between text-ink-muted">
          <dt>Paid to workers</dt>
          <dd className="font-medium tabular-nums text-ink">{rupees(pay)}</dd>
        </div>
        <div className="flex justify-between text-ink-muted">
          <dt>Service fee (20%)</dt>
          <dd className="font-medium tabular-nums text-ink">{rupees(fee)}</dd>
        </div>
        <div className="flex items-baseline justify-between pt-2">
          <dt className="font-semibold text-ink">Total before tax</dt>
          <dd className="text-3xl font-bold tabular-nums text-brand">{rupees(pay + fee)}</dd>
        </div>
      </dl>
    </div>
  );
}
