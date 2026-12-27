"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@workforce/ui";
import { ApiError, apiFetch, downloadCsv } from "@/lib/api";

type EntryType = "SHIFT" | "ATTENDANCE" | "PAYMENT";

type PilotEntry = {
  id: number;
  entryType: EntryType;
  workerName: string;
  workerPhone: string;
  occurredOn: string;
  amountPaise: string | null;
  note: string | null;
  payload: Record<string, unknown>;
};

type PilotPage = { items: PilotEntry[]; nextCursor: number | null; hasNextPage: boolean };

const rupeesFromPaise = (paise: number): string => `₹${(paise / 100).toLocaleString("en-IN")}`;

/**
 * The manual pilot log (plan v2 Stage 1): ops record shifts, attendance and
 * payments by hand while the product modules land in Stage 2. Every write is
 * audited server-side; corrections PATCH rather than delete.
 */
export default function OpsPilotLogPage() {
  const [page, setPage] = useState<PilotPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [entryType, setEntryType] = useState<EntryType>("SHIFT");
  const [workerName, setWorkerName] = useState("");
  const [workerPhone, setWorkerPhone] = useState("");
  const [occurredOn, setOccurredOn] = useState("");
  const [amountRupees, setAmountRupees] = useState("");
  const [venue, setVenue] = useState("");
  const [role, setRole] = useState("");
  const [startedAt, setStartedAt] = useState("");
  const [endedAt, setEndedAt] = useState("");
  const [hourlyRupees, setHourlyRupees] = useState("");
  const [attendanceStatus, setAttendanceStatus] = useState("PRESENT");
  const [hoursWorked, setHoursWorked] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [paidOn, setPaidOn] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    setError(null);
    try {
      const result = await apiFetch<PilotPage>("/ops/pilot-log?limit=25");
      setPage(result);
    } catch (caught) {
      if (caught instanceof ApiError && caught.problem.code === "MFA_REQUIRED") {
        window.location.assign("/sign-in");
        return;
      }
      setError(caught instanceof Error ? caught.message : "could not load the pilot log");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createEntry(): Promise<void> {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const amountPaise = amountRupees.length > 0 ? Math.round(Number(amountRupees) * 100) : undefined;
      const body: Record<string, unknown> = {
        entryType,
        workerName,
        workerPhone,
        occurredOn,
        note: note.length > 0 ? note : undefined,
        ...(amountPaise !== undefined && !Number.isNaN(amountPaise) ? { amountPaise } : {}),
      };
      if (entryType === "SHIFT") {
        body.payload = {
          venue,
          role,
          startedAt,
          endedAt,
          hourlyPayPaise: Math.round(Number(hourlyRupees) * 100),
        };
      } else if (entryType === "ATTENDANCE") {
        body.payload = {
          status: attendanceStatus,
          ...(hoursWorked.length > 0 ? { hoursWorked: Number(hoursWorked) } : {}),
        };
      } else {
        body.payload = { method: paymentMethod, paidOn };
      }

      await apiFetch("/ops/pilot-log", { method: "POST", body });
      setMessage("Entry recorded.");
      setNote("");
      setAmountRupees("");
      await load();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.problem.detail ?? caught.problem.title);
      } else {
        setError(caught instanceof Error ? caught.message : "could not record the entry");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">Pilot log</h1>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void downloadCsv("/ops/pilot-log/export.csv", "pilot-log.csv")}
        >
          Export CSV
        </Button>
      </div>
      <p className="mt-1 text-sm text-ink-muted">
        Manual record of shifts, attendance and payments during the pilot — every change is audited.
      </p>

      <form
        className="mt-6 flex flex-col gap-3 rounded-xl border border-brand/15 bg-white p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void createEntry();
        }}
      >
        <div className="flex flex-wrap gap-2">
          {(["SHIFT", "ATTENDANCE", "PAYMENT"] as const).map((type) => (
            <label
              key={type}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium ${
                entryType === type ? "bg-brand text-white" : "bg-surface text-ink"
              }`}
            >
              <input
                type="radio"
                name="entryType"
                className="sr-only"
                checked={entryType === type}
                onChange={() => setEntryType(type)}
              />
              {type}
            </label>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            required
            placeholder="Worker name"
            className="h-11 rounded-lg border border-brand/20 px-3 text-base"
            value={workerName}
            onChange={(event) => setWorkerName(event.target.value)}
          />
          <input
            required
            placeholder="Worker phone"
            className="h-11 rounded-lg border border-brand/20 px-3 text-base"
            value={workerPhone}
            onChange={(event) => setWorkerPhone(event.target.value)}
          />
          <input
            required
            type="date"
            className="h-11 rounded-lg border border-brand/20 px-3 text-base"
            value={occurredOn}
            onChange={(event) => setOccurredOn(event.target.value)}
          />
          <input
            placeholder={entryType === "PAYMENT" ? "Amount paid (₹)" : "Total amount (₹, optional)"}
            inputMode="decimal"
            className="h-11 rounded-lg border border-brand/20 px-3 text-base"
            value={amountRupees}
            onChange={(event) => setAmountRupees(event.target.value)}
          />
        </div>

        {entryType === "SHIFT" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              placeholder="Venue"
              className="h-11 rounded-lg border border-brand/20 px-3 text-base"
              value={venue}
              onChange={(event) => setVenue(event.target.value)}
            />
            <input
              required
              placeholder="Role (e.g. banquet server)"
              className="h-11 rounded-lg border border-brand/20 px-3 text-base"
              value={role}
              onChange={(event) => setRole(event.target.value)}
            />
            <input
              required
              placeholder="Start (e.g. 6:00 pm)"
              className="h-11 rounded-lg border border-brand/20 px-3 text-base"
              value={startedAt}
              onChange={(event) => setStartedAt(event.target.value)}
            />
            <input
              required
              placeholder="End (e.g. 11:00 pm)"
              className="h-11 rounded-lg border border-brand/20 px-3 text-base"
              value={endedAt}
              onChange={(event) => setEndedAt(event.target.value)}
            />
            <input
              required
              placeholder="Hourly pay (₹)"
              inputMode="decimal"
              className="h-11 rounded-lg border border-brand/20 px-3 text-base"
              value={hourlyRupees}
              onChange={(event) => setHourlyRupees(event.target.value)}
            />
          </div>
        ) : null}

        {entryType === "ATTENDANCE" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              className="h-11 rounded-lg border border-brand/20 bg-white px-3 text-base"
              value={attendanceStatus}
              onChange={(event) => setAttendanceStatus(event.target.value)}
            >
              <option value="PRESENT">Present</option>
              <option value="PARTIAL">Partial</option>
              <option value="ABSENT">Absent</option>
            </select>
            <input
              placeholder="Hours worked (optional)"
              inputMode="decimal"
              className="h-11 rounded-lg border border-brand/20 px-3 text-base"
              value={hoursWorked}
              onChange={(event) => setHoursWorked(event.target.value)}
            />
          </div>
        ) : null}

        {entryType === "PAYMENT" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              className="h-11 rounded-lg border border-brand/20 bg-white px-3 text-base"
              value={paymentMethod}
              onChange={(event) => setPaymentMethod(event.target.value)}
            >
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
              <option value="BANK">Bank</option>
            </select>
            <input
              required
              placeholder="Paid on (e.g. 2026-12-28)"
              className="h-11 rounded-lg border border-brand/20 px-3 text-base"
              value={paidOn}
              onChange={(event) => setPaidOn(event.target.value)}
            />
          </div>
        ) : null}

        <input
          placeholder="Note (optional)"
          className="h-11 rounded-lg border border-brand/20 px-3 text-base"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />

        <Button type="submit" disabled={busy}>
          {busy ? "Recording…" : "Record entry"}
        </Button>
      </form>

      {message !== null ? <p className="mt-3 text-sm text-brand">{message}</p> : null}
      {error !== null ? (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {page !== null && page.items.length > 0 ? (
        <ul className="mt-6 flex flex-col gap-2">
          {page.items.map((entry) => (
            <li key={entry.id} className="rounded-xl border border-brand/15 bg-white p-3 text-sm">
              <span className="font-semibold">{entry.workerName}</span> · {entry.entryType} on{" "}
              {entry.occurredOn}
              {entry.amountPaise !== null ? (
                <span className="font-semibold"> · {rupeesFromPaise(Number(entry.amountPaise))}</span>
              ) : null}
              {entry.note !== null ? <span className="text-ink-muted"> · {entry.note}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
