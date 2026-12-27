import type { Prisma } from "@prisma/client";
import type { PilotLogEntry } from "@prisma/client";

/** Spreadsheets execute cells that start with these; plain numbers are safe. */
const FORMULA_PREFIX = /^[=+\-@\t\r]/;
const PLAIN_NUMBER = /^[+-]?[0-9]+$/;

function csvCell(value: string): string {
  const safe = FORMULA_PREFIX.test(value) && !PLAIN_NUMBER.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** Serializes a pilot entry for logs and CSV without BigInt JSON crashes. */
export function toLoggableEntry(entry: PilotLogEntry): Prisma.InputJsonValue {
  return {
    id: entry.id,
    entryType: entry.entryType,
    workerName: entry.workerName,
    workerPhone: entry.workerPhone,
    occurredOn: entry.occurredOn.toISOString().slice(0, 10),
    amountPaise: entry.amountPaise === null ? null : entry.amountPaise.toString(),
    note: entry.note,
    payload: entry.payload,
  };
}

/** Pure CSV builder — unit-tested; RFC 4180 quoting, CRLF line endings. */
export function entriesToCsv(entries: PilotLogEntry[]): string {
  const header =
    "id,entry_type,worker_name,worker_phone,occurred_on,amount_paise,note,payload";
  const lines = entries.map((entry) =>
    [
      entry.id.toString(),
      entry.entryType,
      entry.workerName,
      entry.workerPhone,
      entry.occurredOn.toISOString().slice(0, 10),
      entry.amountPaise === null ? "" : entry.amountPaise.toString(),
      entry.note ?? "",
      JSON.stringify(entry.payload),
    ]
      .map(csvCell)
      .join(","),
  );
  return [header, ...lines].join("\r\n") + "\r\n";
}
