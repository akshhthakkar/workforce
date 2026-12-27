import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The plan's architecture guard: booking and slot-count writes may exist in
 * exactly one place — modules/booking/booking.service.ts (AGENTS.md
 * invariant #2). This scans the API source and fails when any other file
 * writes bookings or shift slot counts directly.
 */

const SRC_DIR = path.resolve(process.cwd(), "src/modules");
/** Normalized to forward slashes to match the relative paths we compare. */
const ALLOWED_WRITER = "booking/booking.service.ts";

const FORBIDDEN_PATTERNS: RegExp[] = [
  /\.(booking|application)\.(create|createMany|update|updateMany|upsert|delete|deleteMany)\(/,
  /\.slotsFilled\s*[:=]/,
];

async function listSourceFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listSourceFiles(fullPath)));
    } else if (entry.name.endsWith(".ts")) {
      files.push(fullPath);
    }
  }
  return files;
}

describe("booking write-path guard", () => {
  it("confirms the only booking writer is booking.service.ts", async () => {
    const files = await listSourceFiles(SRC_DIR);
    expect(files.length).toBeGreaterThan(0);

    const offenders: string[] = [];
    for (const file of files) {
      const relative = path.relative(SRC_DIR, file).split(path.sep).join("/");
      if (relative === ALLOWED_WRITER) {
        continue;
      }
      const source = await readFile(file, "utf8");
      for (const pattern of FORBIDDEN_PATTERNS) {
        if (pattern.test(source)) {
          offenders.push(`${relative} matches ${pattern.source}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
