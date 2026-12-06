# GDPR notes for the application-form feature

This file documents what the application-form feature (migrations `0017`–`0019`,
`lib/actions/applications.ts`, `lib/actions/gdpr.ts`) actually does for data protection, and — just as
important — what's still a decision for the organization to make. **This is not legal advice.** Before
relying on any of this for real applicants (especially minors), check it against your National
Agency's guidance and, ideally, a real data protection officer.

## What's implemented

- **Special-category data is isolated.** Dietary/health/accessibility answers never go into the
  general `applications.answers` column — they're routed into a separate `application_sensitive_data`
  table (migration `0018`). Viewing them in the staff UI is gated to `owner`/`admin` roles and is
  always logged (`application_access_log`, action `viewed_sensitive`).
- **Separate consent for special-category data.** The public form shows one general "I consent to
  processing" checkbox, and — only if the form includes a dietary/health/accessibility question — a
  second, separate "I explicitly consent to sharing health/dietary/accessibility information" checkbox.
  Both are required independently; bundling them into one checkbox would not satisfy GDPR Art. 9's
  requirement for explicit, specific consent to special-category processing.
- **Minors get a real guardian-confirmation step**, not just a checkbox the minor ticks themselves. If
  the applicant's date of birth puts them under the form's configured age threshold (default 18) as of
  the exchange's start date, the application is held as `pending_guardian_confirmation` and a guardian
  must click a confirm link (a real click, not just opening an email — see
  `components/applications/guardian-confirm-view.tsx`) before the application proceeds. This is a
  reasonable, demonstrable-effort design — not a substitute for checking your National Agency's actual
  rules on minors in youth exchanges.
- **Every access to sensitive data is logged** (`application_access_log`): revealing sensitive answers,
  downloading a document, exporting (CSV, JSON, or the per-applicant subject-access export), and
  accept/reject decisions. This satisfies the "who looked at this" accountability requirement (Art.
  5(2)) — it's not optional and can't be turned off from the UI.
- **Subject access requests (Art. 15)**: the "Export applicant data" button on an application's detail
  page (owner/admin only) produces a full JSON dump of everything held on that applicant — the
  application row, sensitive data, and document metadata.
- **Right to erasure (Art. 17)**: the "Erase applicant data" button deletes uploaded documents from
  storage, nulls out sensitive and personal fields, and marks the row `deleted_at`. The row itself
  survives as a tombstone (status, submission date) so acceptance/rejection counts in reporting don't
  silently change after an erasure.
- **Anonymous submission never touches storage or table RLS directly.** The public `/apply` page's
  submission runs through a server action using the Supabase service-role client (same pattern as the
  existing live-polling tool's anonymous answer submission) — the applicant's browser never gets direct
  database or storage access, so there's nothing for a loose RLS policy to leak.

## Still open — decisions for the organization, not made here

1. **Retention period.** `organizations.applicant_data_retention_days` exists but defaults to `null` —
   there's no automatic deletion yet. EU-grant-funded programmes often tie retention to the project's
   audit period (sometimes several years). Confirm the real number with your National Agency, then
   either set an org-level policy or just use the manual erase action per application once a decision
   is made per applicant.
2. **Privacy notice.** The app doesn't publish one. Before opening any application form, publish a
   notice covering: who the data controller is (the organization, not this software), what's collected
   and why, legal basis per category (plain consent vs. explicit special-category consent for
   health/dietary data), how long it's kept, and who processes it on the organization's behalf —
   Supabase (database/auth/storage), Vercel (hosting), and Resend (email) should all be named as
   processors, with their own DPAs referenced.
3. **Hosting / EU data residency.** The app currently runs on Supabase + Vercel + Resend, which is fine
   for development. Before real applicant data flows through this feature:
   - Confirm which region the Supabase project actually runs in (Project Settings → General →
     Region). Supabase offers EU regions (Frankfurt `eu-central-1`, Paris, Zurich, Stockholm) with a
     published DPA, but **the region can't be changed after project creation** — moving later means a
     real data migration, so it's worth checking now, even though no infrastructure change is being
     made as part of this feature.
   - Sign Supabase's DPA (self-serve from the dashboard) if not already done.
   - Resend has no EU region as of this writing. If a stricter EU-only posture matters, the two options
     already researched are: swap only the email provider for an EU-domiciled one (smaller change), or
     evaluate a fuller EU-only stack (e.g. Nhost) in place of Supabase/Vercel (a much bigger change,
     smaller ecosystem). Neither is done here — this is a decision point to revisit before onboarding
     real organizations, not a recommendation to act on yet.
4. **Who counts as a "guardian".** The form captures a name, email, and self-declared relationship —
   there's no verification that the person confirming consent is actually the applicant's legal
   guardian. This is a known limitation common to lightweight consent flows; a stronger guarantee would
   require identity verification, which is out of scope here.
