# ADR 0001 — Modular monolith

Date: 2026-12-27 · Status: Accepted

## Context

Workforce needs one platform for two hiring modes (self-service and managed
staffing) at pilot scale (hundreds of shifts a day at most). The team is one
developer plus AI agents. Microservices would add deployment, observability
and transaction overhead with none of the scale benefits.

## Decision

One NestJS application composed of strict modules — identity, profiles, pilot,
jobs, booking, staffing, attendance, payments, support, platform — sharing one
PostgreSQL database. Modules interact through each other's exported services
and never write to each other's tables.

## Consequences

- Money and bookings keep single-database transactions (the no-overbooking and
  ledger invariants depend on this).
- Notifications and payments are the natural first candidates to extract if a
  team ever needs independent releases.
- Supabase (managed Postgres) remains swappable: plain Postgres plus the
  session pooler, no Supabase-specific SQL.
