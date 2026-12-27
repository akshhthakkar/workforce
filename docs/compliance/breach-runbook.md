# DPDP Breach Notification Runbook

**Deadline: notify the Data Protection Board within 72 hours of becoming aware of a personal data breach.** (DPDP Act 2023, Section 8(6); Rules 2025, Rule 7.)

This is the operational procedure for the Workforce platform. Print it, keep it accessible, and rehearse it once before going live.

---

## 0. What counts as a breach

Any of the following involving personal data (names, phones, emails, locations, attendance records):

- Unauthorized access to the database, Supabase, or any backup
- A leaked API key, service-role key, or database password
- Documents (ID proofs, profile photos) exposed from private storage
- A compromised staff account used to exfiltrate user data
- Accidental disclosure (email sent to wrong recipient, log file shared publicly)

## 1. Detect and triage (within 1 hour)

| Step | Action | Owner |
|---|---|---|
| 1.1 | Whoever detects the breach notifies the operations lead immediately | Any staff member |
| 1.2 | Operations lead classifies: **Severity 1** (confirmed exposure of many users' data, full database compromise) or **Severity 2** (limited exposure, single record, contained) | Operations lead |
| 1.3 | For Severity 1: rotate all credentials (Supabase, Razorpay, Render, Vercel, GitHub) | Operations lead |
| 1.4 | Log the detection time — the 72-hour clock starts here | Operations lead |

## 2. Contain (within 4 hours)

| Step | Action |
|---|---|
| 2.1 | If the database is compromised: change the Supabase database password; revoke all service keys |
| 2.2 | If a staff account is compromised: suspend the user in Supabase Auth; revoke sessions |
| 2.3 | If documents are exposed: check the storage bucket policies; verify signed URL access logs |
| 2.4 | Take a snapshot of the current state for forensics (Supabase dashboard → Database → Backups) |

## 3. Assess scope (within 12 hours)

| Step | Action |
|---|---|
| 3.1 | Query the audit_logs to determine which records were accessed and by whom |
| 3.2 | Determine the number of affected Data Principals (users) |
| 3.3 | Identify the categories of personal data involved (name, phone, email, location, attendance) |
| 3.4 | Document: what happened, when, what data, how many users, likely consequences |

## 4. Notify the Board (within 72 hours)

**This is the legal obligation. The notification must reach the Data Protection Board of India.**

| Step | Action | Owner |
|---|---|---|
| 4.1 | Prepare the notification: facts, nature of the breach, affected data categories, approximate number of principals, likely consequences, measures taken | Operations lead |
| 4.2 | Submit through the Board's portal (dpbi.gov.in) or as otherwise prescribed | Operations lead |
| 4.3 | Record the submission confirmation number and timestamp | Operations lead |

## 5. Notify affected users (as soon as practicable after Board notification)

| Channel | Template |
|---|---|
| Email | "We have identified a security incident that may have affected your personal data. Here is what happened, what data was involved, and what we are doing about it. If you have questions, contact [privacy contact]." |
| In-app | Banner on the worker and business portals |

**Do not delay user notification** beyond what is necessary to complete the Board notification first.

## 6. Post-incident review (within 1 week)

| Step | Action |
|---|---|
| 6.1 | Root-cause analysis: how did the breach happen, what control failed |
| 6.2 | Implement corrective measures |
| 6.3 | Document everything in `docs/compliance/incident-log.md` |
| 6.4 | If the breach involved a process failure, update this runbook |

---

## Key contacts

| Role | Who | Contact |
|---|---|---|
| Operations lead (breach coordinator) | [Fill before going live] | [phone + email] |
| Legal counsel (DPDP) | [Fill before going live] | [phone + email] |
| Data Protection Board portal | dpbi.gov.in | — |

## Pre-incident checklist (run before going live)

- [ ] All credentials in a password manager, not in plain text
- [ ] Supabase Pro plan with daily backups enabled
- [ ] Backup restore tested and documented
- [ ] This runbook printed and accessible offline
- [ ] Board portal account created (if pre-registration is available)
- [ ] Staff briefed on detection and reporting steps
- [ ] Contact numbers filled in above

---

*This runbook is a living document. Update it after every rehearsal and every incident. Review it quarterly.*
