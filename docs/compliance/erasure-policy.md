# DPDP Erasure Policy

**How Workforce handles data erasure requests under the Digital Personal Data Protection Act 2023.**

**Deadline for compliance: 13 May 2027** (G.S.R. 843(E), 18 months from notification on 13 November 2025).

---

## The tension

The DPDP Act gives Data Principals the right to request erasure of their personal data. But Indian tax and accounting law requires financial records to be retained for statutory periods (typically 8 years for books of account). The Workforce platform resolves this by **anonymizing personal identity fields while retaining financial entries** — the ledger is append-only and cannot be deleted (ADR 0004, enforced by database trigger).

## What we erase vs retain

### Erased (anonymized to unreadable values)

| Field | Becomes |
|---|---|
| `worker_profiles.full_name` | `"Erased user"` |
| `worker_profiles.phone` | `null` |
| `worker_profiles.area` | `null` |
| `users.email` | `"erased-{uuid}@erased.invalid"` |
| `users.phone` | `null` |
| `users.auth_user_id` | `null` (Supabase Auth user is deleted via the Management API) |
| All document files in private storage | Deleted (Supabase Storage remove) |

### Retained (statutory books, append-only)

| Data | Why retained |
|---|---|
| `ledger_entries` (all amounts, account IDs) | Books of account — the amounts and account movements are financial records, not personal data once the account owner's name is erased |
| `payouts` (amounts, status, provider references) | Financial audit trail |
| `invoices` (amounts) | Tax records |
| `bookings.shift_start/shift_end` | Operational records (times, not identities) |
| `attendance_records.status` | Wage-compliance records |
| `audit_logs` | The audit trail itself (contains actor IDs but no names — the names are already erased from profiles) |

## The erasure procedure

### When a worker requests erasure

1. **Verify identity**: the request must come from the authenticated user's own account (no third-party requests without legal authority)
2. **Check for open obligations**: outstanding disputes, incomplete shifts, unpaid earnings → resolve these first
3. **Delete the Supabase Auth user** (Management API `auth.admin.deleteUser`) — this kills their session and prevents re-login
4. **Anonymize the profile**: update `worker_profiles` with the erased values above
5. **Delete storage files**: remove all documents in the user's storage folder
6. **Set `users.auth_user_id = null`** — breaks the link between the (deleted) auth user and the retained financial records
7. **Record the erasure** in the audit log: `action: "user.erasure"`, `entityType: "user"`, `entityId: <userId>` — the audit row does NOT contain the erased name
8. **Confirm to the user** (via their email before it's erased): "Your personal data has been erased. Financial records required by law are retained but no longer linked to your identity."

### When a business requests erasure

Same procedure, plus:
- Check for open staffing orders, unpaid invoices, funded payment intents → these must be settled or refunded first
- Anonymize `business_profiles` (company name → "Erased business", phone → null)
- The business's jobs and shifts are retained (they contain venue and schedule data, not personal identity)

### Timeline

The DPDP Rules 2025 (Rule 10(2)) prescribe erasure periods. Workforce targets completion within **30 days** of a verified request.

## What we do NOT erase

- **Aggregate statistics** (fill rates, attendance rates, payout totals): these contain no personal data
- **Anonymized ledger entries**: the amounts are financial records; the account names are already anonymized
- **Security audit logs**: needed for breach investigation (a lawful ground for retention under Section 8(9))

## Implementation status

| Item | Status |
|---|---|
| 18+ guard at signup | ✅ Built (Stage 1, adultConfirmed) |
| Consent records (versioned) | ✅ Built (Stage 1, consent_records) |
| Audit trail on every mutation | ✅ Built (Stage 1, audit_logs) |
| Document access logging | ✅ Built (audit.service.ts) |
| Auth user deletion | ⚠️ Requires Supabase service-role key — Gate G5 item |
| Profile anonymization endpoint | ⚠️ Stage 5 build item (S5.9) |
| Storage file deletion | ⚠️ Requires Supabase service-role key — Gate G5 item |
| This policy reviewed by a lawyer | ❌ **Aksh's action** — before 13 May 2027 |

---

*This policy must be reviewed by a lawyer familiar with the DPDP Act 2023 and the DPDP Rules 2025 before the 13 May 2027 compliance deadline. The retention periods for financial records should be confirmed with a chartered accountant.*
