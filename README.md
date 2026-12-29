# FinNova portal

FinNova LLC d/b/a Finnova Relief portal. This repository is the system of record for merchant qualification, enrollment, enrolled-merchant upkeep, ISO commissions, files, and transactional email. There is no separate CRM.

The owner approves every merge and deploy. Do not push to `main` from automation, and do not deploy to production from this branch.

## What this portal includes

### Phase 1
- Public merchant qualification with strict gates: restricted states WA/NJ/PA and a $50,000 minimum
- Decline lock and admin-only override with a written reason
- Plan and cost sheet: 22% program fee, 33% weekly collection split, optional Citadel prices
- ISO referral links that stay inactive until agreement, W-9, and ACH are on file

### Phase 2
- Email magic-link login for admin, staff, ISO, and merchant, with route guards per role
- Staff can complete enrollment steps on a merchant's behalf
- Gated enrollment tracker: plan review, disclosures, recorded verbal yes, signer verification, one e-sign packet, Reliant ACH handoff, Zoom onboarding
- Enrollment becomes `active` only after every step and Reliant confirmation
- Weekly payment ledger with fee collection, remaining fee, and settlement availability
- Per-debt tracking, tasks, notes, status history, missed-payment alerts, hold/cancel
- Creditor desk with an import path for the later 45-funder directory; outreach unlocks after signed enrollment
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
| `FINNOVA_DEMO_MODE` | Server | Optional. `true` forces local demo mode |

Never commit real values. `.env.example` is the only env file in git.

## Apply migrations

Phase 1 migrations are applied on the owner's FinNova Supabase project. Add only new Phase 2 files; do not edit applied migrations.

```bash
npx supabase login
npx supabase link --project-ref sldayikxmvkpjcejqeir
npx supabase db push
```

Phase 2 migrations:

- `20261229130000_phase2_enrollment_columns.sql`
- `20261229130100_phase2_upkeep_commissions_files_email.sql`
- `20261229130200_phase2_rls_storage.sql`
- `20261229130300_phase2_rls_followups.sql`

They enable RLS on every new table, seed DRAFT disclosures marked pending attorney approval, create private document buckets, and keep audit/email/commission logs append-only.

## Mocked in this phase

- E-sign provider (`EsignProvider` + mock adapter)
- Reliant / RAM Payment LLC client (`ReliantClient` + mock adapter)
- Demo document downloads (placeholder PDFs; production uses private-bucket signed URLs)
- Demo mode persistence in `.data/` when Supabase is not configured

## Architecture

- Qualification, fee collection, commission accrual, and step gating are pure functions with unit tests
- Public and portal posts are validated with Zod on the server
- PII is not written to the console
- When Supabase is configured, Auth uses magic links and RLS scopes reads by role
- Demo mode keeps the same screens working without owner credentials

## Scripts

```bash
npm run dev
npm run build
npm test
npm run lint
```
