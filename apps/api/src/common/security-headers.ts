import type { NextFunction, Request, Response } from "express";

/**
 * Headers for a JSON API. Responses are private by default; a public handler
 * overrides Cache-Control explicitly.
 */
export function securityHeaders(_request: Request, response: Response, next: NextFunction): void {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  response.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  response.setHeader("Cache-Control", "no-store");
  next();
}
