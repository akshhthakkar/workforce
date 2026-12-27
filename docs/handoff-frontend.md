# Frontend handoff from the backend hardening pass

For whoever is editing `apps/web`, `apps/worker` or `packages/ui`. The backend
pass did not touch those folders. Items are in priority order.

## Broken today

1. **Instant booking always fails.** `POST /api/v1/bookings/instant` requires an
   `Idempotency-Key` header (8-64 characters of `A-Z a-z 0-9 _ -`).
   `apps/worker/src/lib/api.ts` cannot send headers. Add a `headers` option, and
   in `jobs/[id]/page.tsx` send `crypto.randomUUID()`, reusing the same value
   when the user retries the same shift.
2. **Workers have no way to check in or out.**
   - `GET /bookings/mine` now returns `status` (`CONFIRMED` or `CHECKED_IN`) and
     `attendanceId` (number or null) on each item.
   - Check in: `POST /attendance/check-in` with `{ shiftId, code }`, where `code`
     is six digits. After 10 attempts in 15 minutes it answers 429.
   - Check out: `POST /attendance/{attendanceId}/check-out`.
3. **Businesses cannot see the check-in code.** `GET /jobs/{id}/roster` now
   returns `checkInCode` on each item. Show it on the roster.

## Should fix

- Send security headers from both `next.config.ts` files (`nosniff`,
  `frame-ancestors 'none'`, `Referrer-Policy`).
- Job feed: pass an `AbortSignal` to `fetch` and abort the previous request, so
  a slow older response cannot replace a newer one.
- Shift date and slot inputs on the business page have no labels.
- Several links wrap a `<Button>` (landing page, business page). Use
  `buttonVariants()` on the `<a>`.
- Gujarati and Hindi text renders in a fallback font: only the Latin subset of
  Noto Sans is loaded.

## Behaviour changes to know about

- `GET /jobs/{id}` ignores `?workerConfirmed=1`. The venue name is always null
  there; confirmed workers get it from `/bookings/mine`.
- `POST /jobs` rejects a shift that does not end after it starts.

## Added later

- **Attendance approval button (not built).** Businesses no longer need
  two-factor to approve their own shifts. `GET /jobs/{id}/roster` now returns
  `attendanceId`, `attendanceStatus` and `attendanceApproved`. Show "Approve"
  when the status is `COMPLETED` and not yet approved, and call
  `POST /ops/attendance/{attendanceId}/approve`.
- `GET /jobs/mine` and `GET /ops/businesses` return 100 items by default, plus
  `nextCursor`; pass `?cursor=` for the next page.
- Any request can answer 429 with `code: "RATE_LIMITED"`.
