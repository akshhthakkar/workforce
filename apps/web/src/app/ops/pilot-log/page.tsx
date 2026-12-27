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
  FormField,
  Input,
  PageHeader,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workforce/ui";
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
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Pilot log"
        description="Manual record of shifts, attendance, and payments during the pilot — every change is audited."
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() => void downloadCsv("/ops/pilot-log/export.csv", "pilot-log.csv")}
          >
            Export CSV
          </Button>
        }
      />

      {message !== null ? <Alert variant="success">{message}</Alert> : null}
      {error !== null ? <Alert variant="danger">{error}</Alert> : null}

      <Card>
        <CardHeader>
          <CardTitle>Record new entry</CardTitle>
          <CardDescription>Choose entry type and fill the details below.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void createEntry();
            }}
          >
            <div className="flex flex-wrap gap-2">
              {(["SHIFT", "ATTENDANCE", "PAYMENT"] as const).map((type) => (
                <label
                  key={type}
                  className={`cursor-pointer rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    entryType === type
                      ? "border-brand bg-brand text-white"
                      : "border-stroke bg-surface text-ink-muted hover:text-ink"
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

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <FormField label="Worker name">
                <Input
                  required
                  placeholder="Worker name"
                  value={workerName}
                  onChange={(event) => setWorkerName(event.target.value)}
                />
              </FormField>
              <FormField label="Worker phone">
                <Input
                  required
                  placeholder="+91 ..."
                  value={workerPhone}
                  onChange={(event) => setWorkerPhone(event.target.value)}
                />
              </FormField>
              <FormField label="Occurred on">
                <Input
                  required
                  type="date"
                  value={occurredOn}
                  onChange={(event) => setOccurredOn(event.target.value)}
                />
              </FormField>
              <FormField
                label={entryType === "PAYMENT" ? "Amount paid (₹)" : "Total amount (₹, optional)"}
              >
                <Input
                  placeholder="0"
                  inputMode="decimal"
                  value={amountRupees}
                  onChange={(event) => setAmountRupees(event.target.value)}
                />
              </FormField>
            </div>

            {entryType === "SHIFT" ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <FormField label="Venue">
                  <Input
                    required
                    placeholder="Venue"
                    value={venue}
                    onChange={(event) => setVenue(event.target.value)}
                  />
                </FormField>
                <FormField label="Role">
                  <Input
                    required
                    placeholder="e.g. banquet server"
                    value={role}
                    onChange={(event) => setRole(event.target.value)}
                  />
                </FormField>
                <FormField label="Start">
                  <Input
                    required
                    placeholder="6:00 pm"
                    value={startedAt}
                    onChange={(event) => setStartedAt(event.target.value)}
                  />
                </FormField>
                <FormField label="End">
                  <Input
                    required
                    placeholder="11:00 pm"
                    value={endedAt}
                    onChange={(event) => setEndedAt(event.target.value)}
                  />
                </FormField>
                <FormField label="Hourly pay (₹)">
                  <Input
                    required
                    placeholder="120"
                    inputMode="decimal"
                    value={hourlyRupees}
                    onChange={(event) => setHourlyRupees(event.target.value)}
                  />
                </FormField>
              </div>
            ) : null}

            {entryType === "ATTENDANCE" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Status">
                  <Select
                    value={attendanceStatus}
                    onChange={(event) => setAttendanceStatus(event.target.value)}
                  >
                    <option value="PRESENT">Present</option>
                    <option value="PARTIAL">Partial</option>
                    <option value="ABSENT">Absent</option>
                  </Select>
                </FormField>
                <FormField label="Hours worked (optional)">
                  <Input
                    placeholder="e.g. 5"
                    inputMode="decimal"
                    value={hoursWorked}
                    onChange={(event) => setHoursWorked(event.target.value)}
                  />
                </FormField>
              </div>
            ) : null}

            {entryType === "PAYMENT" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Method">
                  <Select
                    value={paymentMethod}
                    onChange={(event) => setPaymentMethod(event.target.value)}
                  >
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="BANK">Bank</option>
                  </Select>
                </FormField>
                <FormField label="Paid on">
                  <Input
                    required
                    placeholder="2026-12-28"
                    value={paidOn}
                    onChange={(event) => setPaidOn(event.target.value)}
                  />
                </FormField>
              </div>
            ) : null}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <FormField label="Note (optional)" className="flex-1">
                <Input
                  placeholder="Any context or reference"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </FormField>
              <Button type="submit" disabled={busy}>
                {busy ? "Recording…" : "Record entry"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {page !== null && page.items.length > 0 ? (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Worker</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Note</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {page.items.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="font-semibold">{entry.workerName}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        entry.entryType === "PAYMENT"
                          ? "success"
                          : entry.entryType === "ATTENDANCE"
                            ? "info"
                            : "brand"
                      }
                    >
                      {entry.entryType}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-ink-muted">{entry.occurredOn}</TableCell>
                  <TableCell className="font-medium tabular-nums">
                    {entry.amountPaise !== null ? rupeesFromPaise(Number(entry.amountPaise)) : "—"}
                  </TableCell>
                  <TableCell className="text-ink-muted">{entry.note ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : null}
    </div>
  );
}
