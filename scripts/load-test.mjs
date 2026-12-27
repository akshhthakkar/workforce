#!/usr/bin/env node
/**
 * Small closed-loop load test for read endpoints. Point it at a local or
 * staging API, never production. Raise RATE_LIMIT_PER_MINUTE on the target or
 * the address limit will answer 429.
 *
 *   node scripts/load-test.mjs http://127.0.0.1:4000/api/v1/jobs/feed
 */
import process from "node:process";

const url = process.argv[2];
if (!url) {
  console.error("usage: node scripts/load-test.mjs <url> [seconds] [concurrency,...]");
  process.exit(1);
}
const seconds = Number(process.argv[3] ?? 10);
const levels = (process.argv[4] ?? "1,10,50").split(",").map(Number);

function percentile(sorted, fraction) {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))] ?? 0;
}

for (const concurrency of levels) {
  const times = [];
  let errors = 0;
  const startedAt = Date.now();
  const endsAt = startedAt + seconds * 1000;
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (Date.now() < endsAt) {
        const from = performance.now();
        try {
          const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
          await response.arrayBuffer();
          if (!response.ok) errors += 1;
        } catch {
          errors += 1;
        }
        times.push(performance.now() - from);
      }
    }),
  );
  const elapsed = (Date.now() - startedAt) / 1000;
  times.sort((a, b) => a - b);
  console.log(
    `concurrency=${concurrency} requests=${times.length} rps=${(times.length / elapsed).toFixed(1)} ` +
      `p50=${percentile(times, 0.5).toFixed(0)}ms p95=${percentile(times, 0.95).toFixed(0)}ms ` +
      `p99=${percentile(times, 0.99).toFixed(0)}ms errors=${errors}`,
  );
}
