import type { NextFunction, Request, Response } from "express";

const WINDOW_MS = 60_000;
const MAX_TRACKED_ADDRESSES = 10_000;

/** Signature-verified provider callbacks and health probes are never limited. */
const EXEMPT = /^\/api\/v1\/(webhooks|health)(\/|$)/;

/**
 * Coarse flood protection per client address, kept in this instance's memory
 * so anonymous reads cost no database write. With N instances the effective
 * ceiling is N times the limit; the per-user write limit is shared.
 */
export function ipRateLimit(limitPerMinute: number) {
  const hits = new Map<string, { count: number; resetsAt: number }>();
  return (request: Request, response: Response, next: NextFunction): void => {
    if (EXEMPT.test(request.path)) {
      next();
      return;
    }
    const now = Date.now();
    const address = request.ip ?? "unknown";
    let entry = hits.get(address);
    if (entry === undefined || entry.resetsAt <= now) {
      if (hits.size >= MAX_TRACKED_ADDRESSES) {
        hits.clear();
      }
      entry = { count: 0, resetsAt: now + WINDOW_MS };
      hits.set(address, entry);
    }
    entry.count += 1;
    if (entry.count > limitPerMinute) {
      response.setHeader("Retry-After", String(Math.ceil((entry.resetsAt - now) / 1000)));
      response.status(429).type("application/problem+json").json({
        type: "about:blank",
        title: "Too Many Requests",
        status: 429,
        code: "RATE_LIMITED",
        instance: request.originalUrl,
      });
      return;
    }
    next();
  };
}
