import { describe, expect, it } from "vitest";
import type { PilotLogEntry } from "@prisma/client";
import { entriesToCsv, toLoggableEntry } from "../src/modules/pilot/pilot-csv";

function entry(overrides: Partial<PilotLogEntry> = {}): PilotLogEntry {
  return {
    id: 1,
    entryType: "PAYMENT",
    workerName: "Ravi Patel",
    workerPhone: "+919999999999",
    workerUserId: null,
    payload: { method: "UPI", paidOn: "2026-12-27" },
    amountPaise: 45000n,
    occurredOn: new Date("2026-12-27T00:00:00Z"),
    recordedById: 7,
    note: 'has "quotes", commas\nand newlines',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as PilotLogEntry;
}

describe("toLoggableEntry", () => {
  it("serializes BigInt amounts as strings so JSON never crashes", () => {
    const loggable = JSON.stringify(toLoggableEntry(entry()));
    expect(loggable).toContain('"amountPaise":"45000"');
  });

  it("keeps null amounts explicit", () => {
    const loggable = toLoggableEntry(entry({ amountPaise: null }));
    expect(loggable).toMatchObject({ amountPaise: null });
  });
});

describe("entriesToCsv", () => {
  it("escapes quotes, commas and newlines per RFC 4180", () => {
    const csv = entriesToCsv([entry()]);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("id,entry_type,worker_name,worker_phone,occurred_on,amount_paise,note,payload");
    expect(lines[1]).toContain('"has ""quotes"", commas');
    expect(lines[1]).toContain("and newlines");
    expect(lines[1]).toContain('45000"');
    expect(csv.endsWith("\r\n")).toBe(true);
  });

  it("emits a header-only file for an empty log", () => {
    expect(entriesToCsv([])).toBe("id,entry_type,worker_name,worker_phone,occurred_on,amount_paise,note,payload\r\n");
  });
});
