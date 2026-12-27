# ADR 0002 — Auth: email OTP + Google, no SMS for now

Date: 2026-12-27 · Status: Accepted

## Context

The original plan used phone OTP via an Indian SMS provider (DLT-registered
MSG91). For the zero-cost development phase this is dropped: DLT registration
is slow, SMS costs money, and email reaches every pilot user today. Workers in
the target market may not check email, so phone numbers stay central to the
product — only the verification channel changes.

## Decision

- Supabase Auth with email OTP and Google sign-in.
- Phone numbers are collected at signup but verified by operations staff
  calling the worker, recorded in `verification_records`
  (method `PHONE_CALL`).
- Staff roles keep TOTP multi-factor authentication.
- All auth lives behind an `AuthProvider`-style interface in the API; no
  controller calls Supabase SDKs directly, so an SMS provider can be added
  later without touching call sites.

## Consequences

- Signup collects the minimum: name, phone, area, languages, 18+ confirmation.
- SMS/WhatsApp channels return at the paid stage (behind `MessagingAdapter`),
  with DLT registration as a prerequisite.
