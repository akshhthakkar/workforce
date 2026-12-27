# Workforce: Architecture and Tech Stack Plan

Prepared for Aksh · 27 December 2026

## What we are building

Workforce connects businesses that need people for a shift or a few days with verified adults who want flexible paid work. It runs in two modes on one platform:

- **Self-service:** a business posts a job, then picks applicants or allows instant booking.
- **Managed staffing:** the Workforce team finds, schedules and replaces the workers for the business.

The first roles are event ushers, registration assistants, banquet servers, stock assistants and retail sales assistants, piloted in Ahmedabad or a similar compact area. The blueprint treats demand, pricing and all targets as unproven, so the plan below starts small and can grow without a rewrite.

## Recommendation in brief

Build a **modular monolith**: one backend, split into clear modules, with one PostgreSQL database and a separate worker process for background jobs. Skip microservices for now. Even 500 shifts a day is a modest load for this design. The harder problems are correct bookings, correct money and reliable operations.

## System architecture

```
  Public site        Worker app        Business portal      Ops console
  (landing page)     (mobile PWA)      (web)                (web, staff only)
        \                 |                   |                  /
         ------------------ HTTPS / REST API --------------------
                                  |
                        NestJS API (stateless)
   identity | jobs | booking | staffing | attendance | payments | support
                                  |
            +---------------------+----------------------+
            |                     |                      |
       PostgreSQL          Redis + BullMQ        Private file storage
       + PostGIS                  |
                          Background worker
              reminders, payouts, reconciliation, invoices
                                  |
           Payment partner | SMS and WhatsApp | Email | Verification partner
```

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Language | TypeScript everywhere | One language and shared validation rules across web and API. |
| Repository | pnpm workspaces + Turborepo | Apps share UI components and types. |
| Web apps | Next.js + Tailwind CSS + shadcn/ui | Fast public pages for search engines and a consistent component set. |
| Mobile | Installable web app (PWA) | No app store needed for the pilot. Add React Native later if usage justifies it. |
| API | NestJS | Enforces module boundaries, roles and validation. |
| Database | PostgreSQL with PostGIS | Bookings and money need transactions and constraints. PostGIS handles “jobs near me”. |
| Data access | Prisma, with raw SQL for locking and location queries | Quick to work with, without giving up control where it matters. |
| Login and files | Supabase (Mumbai region) | Phone OTP, managed Postgres and private storage from one vendor. |
| Jobs and queues | Redis + BullMQ | Retries, scheduled reminders and payout processing. |
| Payments | Razorpay or Cashfree, behind your own adapter | Compare quotes and confirm that the collection and payout flow is permitted before choosing. |
| Messages | SMS for OTP, WhatsApp and web push for updates | Matches how workers already communicate. Register SMS templates (DLT) early. |
| Hosting | Vercel for web, AWS Mumbai for API and worker | Keeps the data path in India. Start with one small container setup, then move to ECS Fargate. |
| Monitoring | Sentry, structured logs, uptime checks | See failures before users report them. |
| Testing and release | Vitest, Playwright, GitHub Actions | Automate booking and payment tests first. |

On MERN: keep React and Node, but use PostgreSQL instead of MongoDB. Overlapping shifts, limited slots and a money ledger fit a relational database much better.

## Backend modules

| Module | Owns |
| --- | --- |
| Identity | Accounts, roles, verification status, consent records |
| Profiles | Workers, businesses, skills, availability |
| Jobs | Listings, shifts, search and filters |
| Booking | Applications, instant booking, rosters, cancellations |
| Staffing | Bulk orders, quotes, backup pool, replacements |
| Attendance | Check-in and check-out codes, supervisor approval, corrections |
| Payments | Funding, ledger, payouts, invoices, refunds |
| Support | Disputes, safety incidents, ratings |
| Platform | Notifications, audit log, reports |

Modules call each other through defined services and never write to each other’s tables. That lets you split one out later, most likely notifications or payments.

## Core data model

- `users` has one `worker` profile, or belongs to a `business`.
- A `job` has many `shifts`. A managed `staffing_order` also creates shifts, so both modes share everything after this point.
- A `booking` links one worker to one shift.
- Each booking has `attendance` records, ledger entries and a `payout`.
- `disputes`, `incidents`, `ratings` and `audit_logs` attach to these records.

## Rules that must never break

1. **No overbooking.** Lock the shift row, check open slots and create the booking in one transaction.
2. **No double-booked worker.** A PostgreSQL exclusion constraint rejects overlapping confirmed shifts.
3. **No duplicate payment.** Every payment request and webhook carries a unique key. Check the provider’s status before any retry.
4. **Money is traceable.** Store amounts in paise as integers, in an append-only, double-entry ledger. Correct mistakes with new entries.
5. **Wages are protected.** An employer’s silence sends the shift to manual review, and undisputed earnings are still paid on time.
6. **Clear states.** Booking, attendance and payout each have their own status, so “work done” never implies “money received”.

## Security and compliance

- Do not store Aadhaar numbers or biometrics. Keep the verification result and a reference from an authorised method, and offer other ID options.
- Encrypt any uploaded documents, restrict access, log every view and delete on a schedule.
- Require a second login step for staff, and fresh verification for bank account changes.
- Show exact venue and contact details only to confirmed workers.
- Build consent notices, data correction and deletion requests now. The main duties under India’s data protection rules apply from [13 May 2027](https://emergelegal.in/dpdp-rules-2025-compliance-deadline-may-2027/).
- Get a lawyer’s view on worker classification, contractor licensing, wages and gig or platform worker duties. India’s labour codes took effect on 21 November 2025, and [state rules are still uneven](https://www.business-standard.com/s/2gAppSI).

## Design for non-technical people

**The rule: a first-time user finishes their main task without any training.**

- Browse jobs before signing up. Ask for verification only at the first application.
- Post a job in three steps: who you need, when and where, then check the price. Templates prefill duties, breaks, overtime, benefits and cancellation terms, and the business names a supervisor.
- Offer “Let us arrange it” on the same screen for businesses that want managed staffing.
- Show three filters first (date, area, pay). Keep the rest under “More filters” with a clear reset.
- One main action per screen, in plain words: “You’re booked”, “Money sent”.
- Sign in with a phone number and OTP. No passwords.
- English, Gujarati and Hindi, icons with text, and light pages for low-cost phones.
- Before launch, five workers and five business owners try it with no help. Fix every screen where someone stops or asks.

| Who | Main navigation |
| --- | --- |
| Worker | Jobs · My shifts · Money (profile sits behind the photo) |
| Business | Post a job · My jobs · Bills (attendance appears on the job on shift day) |
| Operations staff | Today (one queue for checks, orders, payments and issues) · Search |

## Brand and landing page

The brand should feel dependable, local and human. Suggested line: **“Work when you want. Hire when you need.”**

| Element | Direction |
| --- | --- |
| Primary colour | Deep indigo `#1E2A78` for trust |
| Action colour | Marigold `#FFB000` with dark text |
| Background | Warm off-white `#FAF8F3` |
| Type | Noto Sans family, which covers English, Gujarati and Hindi |
| Imagery | Real photos of your own workers and events, taken with consent |

| Section | What it says |
| --- | --- |
| Hero | The brand line, with two buttons: “I need staff” and “I want work” |
| The problem | “50 guests arriving. 3 helpers missing.” |
| How it works | Three steps each for businesses and workers |
| Two ways to hire | “Choose your own team” or “Let us handle it” |
| Who it is for | Weddings, events, hotels, catering, shops |
| Trust | Verified people, clear pay, attendance records, support |
| Clear pricing | Worker pay and service fee shown separately |
| Questions | Payment timing, cancellations, safety, eligibility |
| Final call | A short form for each audience, plus WhatsApp contact |

Publish only claims that are true today. Avoid invented user counts, and do not promise instant payment.

## Build order

| Stage | Build | Move on when |
| --- | --- | --- |
| 1. Eight-week pilot | Landing page, secure sign-up forms, staff tracker. Coordinate by phone and WhatsApp, with no ID documents in chat. | 100 paid shifts and the pilot targets below are met |
| 2. First release (MVP) | Profiles, manual verification, job posting, feed and filters, applications, staffing orders and roster, replacements, attendance codes, ledger, payment partner, billing, support, reports | Real bookings run through the product reliably |
| 3. Automate | Automated payouts and reconciliation, instant booking for eligible workers, job alerts, backup pool tools | Operations stay reliable as volume grows |
| 4. Expand | Native apps, personalised matching, more languages, skill tests, advanced scheduling, integrations, business dashboards, forecasting | Demand justifies each one |

Pilot weeks: 1–2 interview 20 employers and 30 workers; 3–4 recruit 50 workers and 5–10 employers; 5–6 run paid, prefunded shifts; 7–8 review.

Pilot targets: fill rate at least 85%, attendance at least 95%, repeat booking at least 40%, at least 95% of eligible payouts credited within 24 hours, positive contribution per shift, and no unresolved serious safety incident.

## How it scales

| When this happens | Do this |
| --- | --- |
| API gets busy | Run more copies behind a load balancer |
| Job search slows | Add indexes and caching, then a read replica |
| Reminders or payouts queue up | Add background workers |
| Ledger and logs grow large | Partition by month and archive |
| A team needs to release independently | Split that module into its own service |

## Engineering checklist

All 32 items from your list are planned. Three are adapted to fit Workforce: caching, optimistic updates and password hashing. Stage numbers match the build order.

| # | Item | How Workforce does it | Stage |
| --- | --- | --- | --- |
| 1 | Redis caching | Cache listings briefly, never slot or payment checks | 2 |
| 2 | Debounced search | Wait about 300 ms after typing | 2 |
| 3 | Lazy-loaded images | Load images below the first screen when needed | 1 |
| 4 | WebP photos | Next.js image optimisation | 1 |
| 5 | Pagination | Cursor pages for job feed and staff lists | 2 |
| 6 | No N+1 queries | Fetch related data together and check query logs | 2 |
| 7 | Brotli compression | Enable for web pages and API responses | 1 |
| 8 | Skeleton loaders | Job feed and bookings | 2 |
| 9 | Optimistic UI | Only for small actions; bookings and money wait for the server | 2 |
| 10 | No layout shifts | Reserve space for images and cards | 1 |
| 11 | Responsive layouts | Design for phones first | 1 |
| 12 | Empty states | Say what to do next, such as “Get job alerts” | 2 |
| 13 | Page transitions | Short, and off for reduced-motion users | 2 |
| 14 | Argon2id passwords | No passwords: users use OTP, staff use an email link and authenticator. Use Argon2id if passwords are ever added | 2 |
| 15 | Server-only API keys | No secrets in browser code | 1 |
| 16 | Role-based access | Worker, business, operations, finance, admin, plus ownership checks | 2 |
| 17 | SQL injection protection | Parameterised queries, including raw SQL | 1 |
| 18 | Rate limiting | By phone and IP, strictest on OTP | 1 |
| 19 | Secure cookies | HttpOnly, Secure, SameSite and CSRF protection | 2 |
| 20 | Horizontal scaling | Run several API copies when load needs it | 3 |
| 21 | Job queue | BullMQ for payouts, messages and invoices | 2 |
| 22 | Stateless servers | No sessions or files kept on the server | 2 |
| 23 | Load balancing | AWS load balancer in front of API copies | 3 |
| 24 | Circuit breakers | Around payment, SMS and verification partners | 2 |
| 25 | Idempotency keys | Bookings, payments and webhooks | 2 |
| 26 | Automated backups | Database and files, with restore tests | 1 |
| 27 | Structured logging | Request IDs; no ID or bank numbers | 2 |
| 28 | OpenTelemetry tracing | API and background worker | 3 |
| 29 | API timeouts | On every external call; check payout status before retry | 2 |
| 30 | Integration tests | Last slot, shift overlap, repeated webhook, disputed attendance | 2 |
| 31 | Automated rollback | Roll back a release that fails health checks; keep database changes backward compatible | 2 |
| 32 | p95 API latency | Alert above a starting target of 500 ms | 2 |

## Blueprint requirements check

| Requirement | How it is covered |
| --- | --- |
| Verification | Age 18+, identity, business evidence, bank ownership through the payout partner, masked details |
| Skills | Role checks, references and practical trials where needed |
| Job posts | Duties, skills, headcount, venue, dates, shifts, breaks, pay, benefits, overtime, cancellation, supervisor |
| Listing safety | Staff reject misleading, discriminatory or unsafe posts |
| Search | Industry, role, skills, urgency, instant booking, verified business, area, distance, dates, shift time, length, open slots, pay, total earnings, meals and transport; sort by nearest, pay, newest or start |
| Earnings | Per shift, lawful deductions, payout status, reference, history, disputes |
| Payout timing | Start after verification, aim for credit within 24 hours, show multi-day schedule before acceptance |
| Wage protection | Prefunding or approved credit, wage reserve, no unlicensed wallet, rules for partial shifts and refunds |
| Notifications | Opt-in job matches, decisions, reminders, changes, cancellations, payouts |
| Replacements | Opt-in backup pool, replacement or agreed refund, earned wages untouched |
| Safety and support | Site checks, emergency contact, harassment reporting, incident records, grievances, fair rating appeals |
| Billing | Quote, funding status, itemised invoice with pay, fee and tax shown separately, refunds |
| Privacy | Notice, correction, deletion periods, access logs |
| Reporting | Pilot targets and unit economics on a staff dashboard |

## Decisions still open

- Payment partner and the lawful settlement arrangement
- Identity verification provider
- Company structure, contracts, insurance and cancellation terms
- Service fee for each mode. The blueprint’s ₹200 on a ₹1,000 shift is an assumption.
- Check that the name Workforce and a suitable domain can be used
