# Graph Report - workforce  (2026-12-27)

## Corpus Check
- 203 files · ~68,781 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 4, .example 1, .webmanifest 1)

## Summary
- 1571 nodes · 3103 edges · 130 communities (72 shown, 58 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 108 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3cdb7282`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- http-exception.filter.ts
- devDependencies
- apply-sql-migrations.mjs
- db
- compilerOptions
- compilerOptions
- ui/package.json
- config/package.json
- scripts
- services
- db/package.json
- db/tsconfig.typecheck.json
- worker/src/app/layout.tsx
- web/package.json
- worker/next.config.ts
- compilerOptions
- compilerOptions
- tasks
- errors.ts
- api/package.json
- types/package.json
- worker/package.json
- payments.controller.ts
- notification.service.ts
- auth.decorators.ts
- allowBuilds
- nest-cli.json
- PrismaLifecycle
- ProbeErrorController
- pilot-log.service.ts
- scripts
- worker/vercel.json
- @nestjs/common
- dependencies
- jobs.controller.ts
- web/vercel.json
- "business_profiles"
- staffing.controller.ts
- queue.service.ts
- apiFetch
- web/postcss.config.mjs
- worker/postcss.config.mjs
- index.mjs
- RequestId
- SupportService
- AuthIdentity
- app.module.ts
- stage3.integration.spec.ts
- CurrentIdentity
- web/src/lib/api.ts
- apiFetch
- email-adapter.ts
- health.spec.ts
- 20261227160000_stage3_attendance_money/migration.sql
- BookingService
- app/sign-in/page.tsx
- stage4.integration.spec.ts
- Button
- 20261227150000_stage2_jobs_booking/migration.sql
- Roles
- TaskHandlerRegistry
- dependencies
- 20261227140000_stage1_profiles_pilot/migration.sql
- business/page.tsx
- 20261227170000_stage4_staffing_support/migration.sql
- env.ts
- .createFundIntent
- attendance.service.ts
- api/tsconfig.typecheck.json
- scripts
- pilot-log/page.tsx
- jobs/page.tsx
- db/tsconfig.json
- types/tsconfig.json
- api/tsconfig.json
- FakeProvider
- compilerOptions
- web/src/app/layout.tsx
- LoggingInterceptor
- api/vercel.json
- 20261227130000_scheduled_tasks/migration.sql
- 0009_ledger_append_only.sql
- bullmq
- ioredis
- razorpay
- zod@^4.1.0
- @nestjs/testing

## God Nodes (most connected - your core abstractions)
1. `@nestjs/common` - 68 edges
2. `AuthIdentity` - 60 edges
3. `CurrentIdentity` - 53 edges
4. `RequestId` - 41 edges
5. `Roles()` - 32 edges
6. `apiFetch()` - 28 edges
7. `AuditService` - 27 edges
8. `Button()` - 25 edges
9. `PRISMA_CLIENT` - 22 edges
10. `QueueService` - 20 edges

## Surprising Connections (you probably didn't know these)
- `ApiError` --references--> `ProblemDetails`  [EXTRACTED]
  apps/worker/src/lib/api.ts → packages/types/src/errors.ts
- `OnboardingPage()` --calls--> `Button()`  [EXTRACTED]
  apps/worker/src/app/(auth)/onboarding/page.tsx → packages/ui/src/button.tsx
- `SignInPage()` --calls--> `Button()`  [EXTRACTED]
  apps/worker/src/app/(auth)/sign-in/page.tsx → packages/ui/src/button.tsx
- `JobDetailPage()` --calls--> `Button()`  [EXTRACTED]
  apps/worker/src/app/jobs/[id]/page.tsx → packages/ui/src/button.tsx
- `BusinessStaffingPage()` --calls--> `Button()`  [EXTRACTED]
  apps/web/src/app/business/staffing/page.tsx → packages/ui/src/button.tsx

## Import Cycles
- None detected.

## Communities (130 total, 58 thin omitted)

### Community 0 - "http-exception.filter.ts"
Cohesion: 0.16
Nodes (9): AllExceptionsFilter, RFC-7807, isPayload(), NestExceptionPayload, problemFromException(), RFC-7807, REQUEST_ID_HEADER, RequestWithId (+1 more)

### Community 1 - "devDependencies"
Cohesion: 0.13
Nodes (15): devDependencies, eslint@^9.30.0, @nestjs/cli@^11.0.0, supertest@^7.1.0, @types/express@^5.0.0, @types/supertest@^7.0.0, typescript@^5.8.0, vitest@^3.2.0 (+7 more)

### Community 2 - "apply-sql-migrations.mjs"
Cohesion: 0.10
Nodes (15): FORBIDDEN_PATTERNS, listSourceFiles(), SRC_DIR, rootEnvPath, ADR-0003, main(), MIGRATIONS_DIR, loadRootEnv() (+7 more)

### Community 3 - "db"
Cohesion: 0.05
Nodes (43): name, runs-on, steps, concurrency, cancel-in-progress, group, env, name (+35 more)

### Community 4 - "compilerOptions"
Cohesion: 0.06
Nodes (33): compilerOptions, esModuleInterop, paths, resolveJsonModule, exclude, extends, include, compilerOptions (+25 more)

### Community 5 - "compilerOptions"
Cohesion: 0.14
Nodes (14): compilerOptions, declaration, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution, noFallthroughCasesInSwitch (+6 more)

### Community 6 - "ui/package.json"
Cohesion: 0.08
Nodes (30): dependencies, class-variance-authority@^0.7.1, clsx@^2.1.1, tailwind-merge@^3.3.0, devDependencies, eslint@^9.30.0, @types/react@^19.1.0, typescript@^5.8.0 (+22 more)

### Community 7 - "config/package.json"
Cohesion: 0.10
Nodes (20): defineEslintConfig(), devDependencies, eslint@^9.30.0, @eslint/js@^9.30.0, globals@^16.3.0, typescript-eslint@^8.35.0, exports, ./eslint (+12 more)

### Community 8 - "scripts"
Cohesion: 0.09
Nodes (23): devDependencies, prettier@^3.6.0, turbo@^2.5.0, engines, node, name, packageManager, prettier (+15 more)

### Community 9 - "services"
Cohesion: 0.09
Nodes (21): databases, maxmemoryPolicy, name, plan, type, fromResource, key, sync (+13 more)

### Community 10 - "db/package.json"
Cohesion: 0.07
Nodes (33): dependencies, @prisma/client@^6.16.0, devDependencies, eslint@^9.30.0, pg@^8.16.0, prisma@^6.16.0, @types/pg@^8.15.0, typescript@^5.8.0 (+25 more)

### Community 11 - "db/tsconfig.typecheck.json"
Cohesion: 0.22
Nodes (8): compilerOptions, declaration, noEmit, rootDir, sourceMap, exclude, extends, include

### Community 12 - "worker/src/app/layout.tsx"
Cohesion: 0.17
Nodes (4): nextConfig, metadata, notoSans, viewport

### Community 13 - "web/package.json"
Cohesion: 0.07
Nodes (40): dependencies, next@^15.5.0, react@^19.1.0, react-dom@^19.1.0, @supabase/supabase-js@^2.121.0, @workforce/types@workspace:*, @workforce/ui@workspace:*, devDependencies (+32 more)

### Community 14 - "worker/next.config.ts"
Cohesion: 0.22
Nodes (7): nextConfig, withSerwist, serwist@^9.1.0, @serwist/next@^9.1.0, serwist, serwist, @serwist/next

### Community 15 - "compilerOptions"
Cohesion: 0.25
Nodes (7): compilerOptions, declaration, noEmit, rootDir, sourceMap, extends, include

### Community 16 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, jsx, lib, module, moduleResolution, noEmit (+6 more)

### Community 17 - "tasks"
Cohesion: 0.13
Nodes (14): dependsOn, outputs, cache, dependsOn, persistent, $schema, tasks, build (+6 more)

### Community 18 - "errors.ts"
Cohesion: 0.23
Nodes (7): PROBLEM_CONTENT_TYPE, problemDetailsSchema, RFC-7807, CursorPage, cursorPageSchema, CursorQuery, cursorQuerySchema

### Community 19 - "api/package.json"
Cohesion: 0.20
Nodes (9): @workforce/db@workspace:*, @types/node@^24.0.0, @workforce/config@workspace:*, @types/node, @workforce/config, name, private, version (+1 more)

### Community 20 - "types/package.json"
Cohesion: 0.10
Nodes (24): dependencies, zod@^4.1.0, devDependencies, eslint@^9.30.0, typescript@^5.8.0, vitest@^3.2.0, @workforce/config@workspace:*, exports (+16 more)

### Community 21 - "worker/package.json"
Cohesion: 0.12
Nodes (22): devDependencies, eslint@^9.30.0, postcss@^8.5.0, tailwindcss@^4.1.0, @tailwindcss/postcss@^4.1.0, @types/node@^24.0.0, @types/react@^19.1.0, @types/react-dom@^19.1.0 (+14 more)

### Community 22 - "payments.controller.ts"
Cohesion: 0.06
Nodes (24): LedgerAccounts, LedgerService, PostEntryInput, ADR-0008, CreateFundOrderInput, FundOrder, PAYMENT_PROVIDER, PaymentProviderPort (+16 more)

### Community 23 - "notification.service.ts"
Cohesion: 0.05
Nodes (28): AttendanceModule, EMAIL_ADAPTER, EmailAdapterPort, LogEmailAdapter, badRequest(), preferenceItemSchema, requireWorker(), updatePreferencesSchema (+20 more)

### Community 24 - "auth.decorators.ts"
Cohesion: 0.06
Nodes (24): ADR-0002, AuthGuard, authProblem(), ADR-0002, SupabaseIdentity, IdentityModule, decodeJwtPayload(), JwtPayload (+16 more)

### Community 25 - "allowBuilds"
Cohesion: 0.25
Nodes (7): allowBuilds, esbuild, msgpackr-extract, prisma, @prisma/client, @prisma/engines, packages

### Community 26 - "nest-cli.json"
Cohesion: 0.40
Nodes (4): compilerOptions, deleteOutDir, $schema, sourceRoot

### Community 29 - "pilot-log.service.ts"
Cohesion: 0.06
Nodes (25): csvCell(), entriesToCsv(), toLoggableEntry(), PilotEntryInput, pilotEntrySchema, PilotEntryUpdate, pilotEntryUpdateSchema, PilotQuery (+17 more)

### Community 30 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, typecheck

### Community 31 - "worker/vercel.json"
Cohesion: 0.40
Nodes (4): framework, headers, regions, $schema

### Community 32 - "@nestjs/common"
Cohesion: 0.11
Nodes (21): BOOKING_CODES, InstantBookingInput, shiftEarningsPaise(), LockedShiftRow, AppUserRef, FeedRow, ADR-0002, verificationSchema (+13 more)

### Community 33 - "dependencies"
Cohesion: 0.12
Nodes (16): dependencies, @nestjs/common@^11.0.0, @nestjs/core@^11.0.0, @nestjs/platform-express@^11.0.0, pino@^9.7.0, @prisma/client@^6.16.0, reflect-metadata@^0.2.2, rxjs@^7.8.2 (+8 more)

### Community 34 - "jobs.controller.ts"
Cohesion: 0.08
Nodes (18): Public(), BusinessJobsController, OpsJobsController, parseOrThrow(), ParseResult, PublicJobsController, requirePositiveInt(), ApplicationDecision (+10 more)

### Community 35 - "web/vercel.json"
Cohesion: 0.50
Nodes (3): framework, regions, $schema

### Community 36 - ""business_profiles""
Cohesion: 0.38
Nodes (6): "users", users_email_key, users_phone_key, "business_profiles", business_profiles_user_id_key, users_auth_user_id_key

### Community 37 - "staffing.controller.ts"
Cohesion: 0.11
Nodes (11): badRequest(), BusinessStaffingController, OpsStaffingController, parseOrThrow(), staffingProblem(), QuoteInput, quoteSchema, ReplacementInput (+3 more)

### Community 38 - "queue.service.ts"
Cohesion: 0.12
Nodes (19): MAX_TASK_ATTEMPTS, PROCESSING_LEASE_SECONDS, QUEUE_NAME, redactUrlCredentials(), retryBackoffMs(), SWEEPER_INTERVAL_MS, SWEEPER_JOB_NAME, SWEEPER_SCHEDULER_ID (+11 more)

### Community 39 - "apiFetch"
Cohesion: 0.11
Nodes (27): LANGUAGES, OnboardingPage(), submit(), ADR-0002, SignInPage(), requestCode(), signInWithGoogle(), verifyCode() (+19 more)

### Community 51 - "RequestId"
Cohesion: 0.12
Nodes (8): badRequest(), checkInSchema, OpsAttendanceController, requirePositiveInt(), WorkerAttendanceController, attendanceProblem(), AttendanceService, RequestId

### Community 52 - "SupportService"
Cohesion: 0.13
Nodes (7): badRequest(), BusinessSupportController, OpsSupportController, WorkerSupportController, isPrismaUniqueViolation(), supportProblem(), SupportService

### Community 53 - "AuthIdentity"
Cohesion: 0.12
Nodes (9): AuthIdentity, parseOrThrow(), ParseResult, ProfilesController, ADR-0002, WorkerBackupPoolController, conflict(), ProfilesService (+1 more)

### Community 54 - "app.module.ts"
Cohesion: 0.08
Nodes (10): RequestIdInterceptor, BookingModule, HealthModule, OpsModule, PlatformModule, ProfilesModule, ReportsModule, StaffingModule (+2 more)

### Community 55 - "stage3.integration.spec.ts"
Cohesion: 0.12
Nodes (6): makeDisputedBooking(), makeOutboxQueue(), ADR-0005, prisma, listTablesWithoutRls(), ADR-0006

### Community 56 - "CurrentIdentity"
Cohesion: 0.21
Nodes (6): badRequest(), BusinessBookingsController, requirePositiveInt(), requireWorker(), WorkerBookingsController, CurrentIdentity

### Community 57 - "web/src/lib/api.ts"
Cohesion: 0.14
Nodes (12): ADR-0002, BusinessItem, OpsLayout(), OpsSignOut(), ApiError, authHeaders(), AuthMe, downloadCsv() (+4 more)

### Community 58 - "apiFetch"
Cohesion: 0.17
Nodes (15): BillsPage(), Invoice, BusinessStaffingPage(), decideOrder(), requestStaffing(), rupees(), StaffingOrder, statusBadge() (+7 more)

### Community 59 - "email-adapter.ts"
Cohesion: 0.15
Nodes (9): createLogger(), Logger, PINO_LEVELS, ENV, LOGGER, ConfigModule, LogLevel, BREVO_SENDER (+1 more)

### Community 60 - "health.spec.ts"
Cohesion: 0.18
Nodes (5): Env, APP_NAME, HealthController, HealthService, testEnv

### Community 61 - "20261227160000_stage3_attendance_money/migration.sql"
Cohesion: 0.18
Nodes (18): "attendance_records", attendance_records_booking_id_key, attendance_records_worker_user_id_status_idx, "invoices", invoices_business_profile_id_idx, "ledger_accounts", ledger_accounts_name_key, "ledger_entries" (+10 more)

### Community 62 - "BookingService"
Cohesion: 0.16
Nodes (4): bookingProblem(), BookingService, isOverlapViolation(), isPrismaUniqueViolation()

### Community 63 - "app/sign-in/page.tsx"
Cohesion: 0.29
Nodes (15): BusinessOnboardingPage(), submit(), problemMessage(), SignInPage(), enrollMfa(), requestCode(), routeByRole(), signInWithGoogle() (+7 more)

### Community 64 - "stage4.integration.spec.ts"
Cohesion: 0.16
Nodes (7): REPLACEMENT_TASK_TYPE, STAFFING_CODES, STAFFING_FEE_DENOMINATOR, STAFFING_FEE_NUMERATOR, StaffingRequestInput, seedCompletedShift(), seedConfirmedBooking()

### Community 65 - "Button"
Cohesion: 0.21
Nodes (10): OpsWorkersPage(), recordCall(), ADR-0002, WorkerItem, WorkersPage, HomePage(), Button(), ButtonProps (+2 more)

### Community 66 - "20261227150000_stage2_jobs_booking/migration.sql"
Cohesion: 0.25
Nodes (12): "applications", applications_shift_id_worker_user_id_key, applications_worker_user_id_status_idx, "bookings", bookings_idempotency_key_key, bookings_shift_id_worker_user_id_key, bookings_worker_user_id_idx, "jobs" (+4 more)

### Community 67 - "Roles"
Cohesion: 0.21
Nodes (5): classMetadata(), Roles(), StaffOnly(), OpsController, ReportsController

### Community 68 - "TaskHandlerRegistry"
Cohesion: 0.19
Nodes (7): QueueModule, QUEUE_PORT, TaskHandler, TaskHandlerRegistry, TaskPayload, makeOutboxQueue(), sampleTask

### Community 69 - "dependencies"
Cohesion: 0.15
Nodes (13): dependencies, next@^15.5.0, react@^19.1.0, react-dom@^19.1.0, @supabase/supabase-js@^2.121.0, @workforce/types@workspace:*, @workforce/ui@workspace:*, next (+5 more)

### Community 70 - "20261227140000_stage1_profiles_pilot/migration.sql"
Cohesion: 0.23
Nodes (12): "audit_logs", audit_logs_entity_type_entity_id_idx, "consent_records", consent_records_user_id_idx, "pilot_log", pilot_log_entry_type_occurred_on_idx, "rate_limits", rate_limits_bucket_key_key (+4 more)

### Community 71 - "business/page.tsx"
Cohesion: 0.23
Nodes (10): Applicant, BusinessHomePage(), decide(), openApplicants(), postJob(), DraftShift, emptyShift(), formatWhen() (+2 more)

### Community 72 - "20261227170000_stage4_staffing_support/migration.sql"
Cohesion: 0.26
Nodes (11): "disputes", disputes_booking_id_idx, "incidents", incidents_reported_by_id_idx, "notification_preferences", notification_preferences_user_id_event_type_key, "ratings", ratings_booking_id_key (+3 more)

### Community 73 - "env.ts"
Cohesion: 0.25
Nodes (7): AppModule, envSchema, loadEnv(), ADR-0002, ADR-0008, bootstrap(), loadRootEnvIfPresent()

### Community 75 - "attendance.service.ts"
Cohesion: 0.31
Nodes (5): ATTENDANCE_CODES, AUTO_REVIEW_GRACE_MS, AUTO_REVIEW_TASK_TYPE, toLoggable(), ADR-0008

### Community 76 - "api/tsconfig.typecheck.json"
Cohesion: 0.25
Nodes (7): compilerOptions, declaration, noEmit, sourceMap, exclude, extends, include

### Community 77 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, dev, lint, start:prod, test, typecheck

### Community 78 - "pilot-log/page.tsx"
Cohesion: 0.33
Nodes (6): EntryType, OpsPilotLogPage(), createEntry(), PilotEntry, PilotPage, rupeesFromPaise()

### Community 79 - "jobs/page.tsx"
Cohesion: 0.33
Nodes (5): DISTANCE_CHOICES, FeedItem, FeedPage, formatWhen(), JobsPage()

### Community 80 - "db/tsconfig.json"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, exclude, extends, include

### Community 81 - "types/tsconfig.json"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, exclude, extends, include

### Community 83 - "api/tsconfig.json"
Cohesion: 0.33
Nodes (4): exclude, extends, include, $schema

### Community 85 - "compilerOptions"
Cohesion: 0.40
Nodes (5): compilerOptions, emitDecoratorMetadata, experimentalDecorators, outDir, sourceMap

### Community 88 - "api/vercel.json"
Cohesion: 0.50
Nodes (3): buildCommand, framework, $schema

### Community 89 - "20261227130000_scheduled_tasks/migration.sql"
Cohesion: 0.83
Nodes (3): "scheduled_tasks", scheduled_tasks_status_run_after_idx, scheduled_tasks_task_type_ref_id_key

## Knowledge Gaps
- **36 isolated node(s):** `ADR-0005`, `ADR-0005`, `ADR-0005`, `ADR-0005`, `ADR-0005` (+31 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 574 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **58 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@nestjs/common` connect `@nestjs/common` to `http-exception.filter.ts`, `api/package.json`, `payments.controller.ts`, `notification.service.ts`, `auth.decorators.ts`, `pilot-log.service.ts`, `dependencies`, `jobs.controller.ts`, `staffing.controller.ts`, `queue.service.ts`, `RequestId`, `SupportService`, `AuthIdentity`, `app.module.ts`, `stage3.integration.spec.ts`, `CurrentIdentity`, `email-adapter.ts`, `health.spec.ts`, `stage4.integration.spec.ts`, `Roles`, `TaskHandlerRegistry`, `attendance.service.ts`?**
  _High betweenness centrality (0.122) - this node is a cross-community bridge._
- **What connects `ADR-0005`, `ADR-0005`, `ADR-0005` to the rest of the system?**
  _36 weakly-connected nodes found - possible missing edges._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Why does `ProblemDetails` connect `web/src/lib/api.ts` to `http-exception.filter.ts`, `errors.ts`, `apiFetch`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `apply-sql-migrations.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._
- **Why does `@serwist/next` connect `worker/next.config.ts` to `worker/package.json`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Should `db` be split into smaller, more focused modules?**
  _Cohesion score 0.05391120507399577 - nodes in this community are weakly interconnected._