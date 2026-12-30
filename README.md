# FinNova portal

FinNova LLC d/b/a Finnova Relief portal. This repository is the system of record for merchant qualification, enrollment, enrolled-merchant upkeep, ISO commissions, files, and transactional email. There is no separate CRM.

The owner approves every merge and deploy. Do not push to `main` from automation, and do not deploy to production from this branch.

## What this portal includes

### Phase 1
- Public merchant qualification with strict gates: restricted states WA/NJ/PA and a $50,000 minimum
- Decline lock and admin-only override with a written reason
- Plan and cost sheet: 22% program fee, 33% weekly collection split, optional Citadel prices
- ISO referral links that turn on after the partner agreement is signed and the ISO is active

### Phase 2
- Email and password login for admin, staff, ISO, and merchant, with route guards per role and staff 2FA
- Staff complete staff enrollment steps, including uploads and the signed packet. Only the merchant can accept disclosures.
- Gated enrollment tracker: sales close, disclosures, recorded verbal yes, signer verification, Zoom onboarding, e-sign, wire, Reliant, Citadel, outstanding documents, weekly draw
- Enrollment becomes `active` only after every step and Reliant confirmation
- Weekly payment ledger with fee collection, remaining fee, and settlement availability
- Per-debt tracking, tasks, notes, status history, missed-payment alerts, hold/cancel
- Creditor desk with an import path for the later 45-funder directory; outreach unlocks after Zoom onboarding completions
- ISO commission ledger, payout batches, monthly statements (CSV/PDF), and ISO resources
- Document centers with private buckets, signed downloads, and access audit
- Resend transactional email with `email_logs`; demo/no-key mode logs instead of sending

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

If the Supabase environment variables are empty, the app runs in local demo mode. Use `/login` and the role buttons:

- admin
- staff (Kiana)
- iso
- merchant
- negotiator
- compliance

Demo referral codes:

- Active: `/r/FOUNDING1`
- Inactive: `/r/PENDING1`

## Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser and server | Supabase project URL. Owner project ref: `sldayikxmvkpjcejqeir` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server | Public anon key; RLS still applies |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Server writes, audit inserts, and admin lookups |
| `RESEND_API_KEY` | Server only | Resend API key. Leave empty to log emails instead of sending |
| `RESEND_FROM_EMAIL` | Server only | From address on `finnnovarelief.com` |
| `LEAD_NOTIFY_EMAILS` | Server only | Comma-separated team addresses that get every `/book` request. Defaults to zayn@ and jana@finnnovarelief.com |
| `FINNOVA_DEMO_MODE` | Server | Optional. `true` forces local demo mode |

Never commit real values. `.env.example` is the only env file in git.

### Phase 3
- Role escalation guards, tightened RLS, fixed function `search_path`, and local RLS tests
- Phase 2 reads and writes go to Supabase when env is configured; demo mode stays the fallback
- Negotiator and compliance roles, assigned-file desk, creditor contacts, CSV import, outreach, offers, settlement gate, legal events
- Intake flags for secured/consumer debt, lawsuits, other programs, and affordability
- Program weekly payment with a minimum rounded up to the cent so the 22% fee clears in 26 weeks ($2,564.11 per $100,000) and an admin exception below that floor
- Complaint clocks, cancellation/refund/clawback requests, retention and legal hold
- ISO tiers from admin-editable database settings: public 15%, negotiated starting offer default 20%, level-ups at 10 active / 25% and 20 active / 30%, training gate, 90-day grace hold
- Per-state program rules; WA/NJ/PA remain hard-blocked until compliance confirms state rules
- Wire recording with a configurable step that defaults after e-sign until compliance/attorney review of advance-fee rules
- ISO portal levels Rookie, Partner, Elite, and Legend, with badges, streaks, leaderboards, challenges, and visual-only animations. Names, thresholds, and rewards are admin-editable. Commission math is unchanged.
- ISO spiffs: a cash bonus when an ISO's referred files enroll in volume inside one calendar month (shipped rule: 10 files pays $1,000). Awards are detected automatically, shown on the ISO dashboard with a celebration, and reviewed at Admin, Spiffs (approve, mark paid, void) before anything is paid. Every change is audit-logged.
- Scheduled partner emails, all paused until turned on at Admin, Emails: a Monday weekly summary (`iso.weekly_summary`), a short reminder on Wednesday, Friday, Saturday, and Sunday (`iso.nudge`), and a spiff-earned notice (`iso.spiff_earned`). Days and the UTC send hour live in `program_settings` (`iso_nudge_days`, `iso_nudge_hour_utc`). The hourly cron sends them.

## Apply migrations

The first 11 migrations are already applied on the owner's FinNova Supabase project. Add only new files; do not edit applied migrations. Do not apply Phase 3 until the owner says so.

```bash
npx supabase login
npx supabase link --project-ref sldayikxmvkpjcejqeir
npx supabase db push
```

Phase 3 migrations (apply only after owner OK; do not apply from automation):

- `20261229140000_phase3_add_roles.sql`
- `20261229140100_phase3_settings_and_modules.sql`
- `20261229140200_phase3_security.sql`
- `20261229140300_phase3_rls_followups.sql`
- `20261229140400_phase3_owner_decisions.sql`
- `20261229140500_phase3_iso_game.sql`

Local RLS checks: `npm run test:rls` against local Postgres. Do not run that script against the hosted project.

Phase 2 migrations:

- `20261229130000_phase2_enrollment_columns.sql`
- `20261229130100_phase2_upkeep_commissions_files_email.sql`
- `20261229130200_phase2_rls_storage.sql`
- `20261229130300_phase2_rls_followups.sql`

They enable RLS on every new table, seed the enrollment disclosure, create private document buckets, and keep audit/email/commission logs append-only.

## Mocked in this phase

- In-house e-sign (`lib/esign`): admin and staff upload a PDF at `/admin/esign`, place signature, initials, date, name, text and checkbox fields, and send it. Signers get a one-time link to `/sign/[token]` (no account needed), consent under ESIGN/UETA, and sign by typing or drawing. Every open, consent, signature, decline, reminder, void and download is written to `esign_events` with IP address and device, the signed PDF gets a certificate of completion appended, and the original and signed hashes are stored. Files live in the private `esign-documents` bucket. The old `EsignProvider` mock remains only for the enrollment tracker step.
- Reliant / RAM Payment LLC client (`ReliantClient` + mock adapter)
- Local document downloads when Supabase is not configured. Production uses private-bucket signed URLs.
- Demo mode persistence in `.data/` when Supabase is not configured

## Architecture

- Qualification, fee collection, commission accrual, and step gating are pure functions with unit tests
- Public and portal posts are validated with Zod on the server
- PII is not written to the console
- When Supabase is configured, Auth uses email and password, and RLS scopes reads by role
- Demo mode keeps the same screens working without owner credentials

## Scripts

```bash
npm run dev
npm run build
npm test
npm run lint
```
