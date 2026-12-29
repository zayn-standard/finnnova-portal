# FinNova portal

Phase 1 of the FinNova LLC d/b/a Finnova Relief portal. This repository is the system of record for merchant qualification and the schema for later onboarding, ISO, creditor-desk, and audit work. There is no separate CRM.

The owner approves every merge and deploy. Do not push to `main` from automation, and do not deploy to production from this branch.

## What Phase 1 includes

- Next.js App Router application with a FinNova-branded landing page and portal shell
- Supabase clients wired only through environment variables
- SQL migrations for schema, RLS, append-only audit logging, private storage buckets, and configurable program rules
- ISO referral links at `/r/[code]` that stay inactive until agreement, W-9, and ACH are on file
- Public merchant qualification form
- Strict qualification gates:
  - Restricted states (seeded as WA, NJ, PA) on business address, every entity formation state and address, owner address, and every bank-statement address
  - Minimum total enrolled unsecured business debt (seeded at $50,000)
- Decline lock: a declined EIN, owner, or email cannot resubmit around the decision
- Admin-only override with a written reason, recorded with who and when
- Plan and cost sheet: 22% program fee, 33% weekly collection split, optional Citadel prices
- Unit tests for state rejection, the debt minimum, decline lock, override rules, fee math, and ISO tiers

Later phases (schema is ready, flows are not built): disclosure checkboxes, recorded verbal yes, signer verification, one e-sign packet, Reliant ACH handoff, staff/ISO dashboards, commission reports, and the creditor desk.

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

If the Supabase environment variables are empty, the app runs in local demo mode. Demo referral codes:

- Active: `/r/FOUNDING1`
- Inactive: `/r/PENDING1`

Admin overrides in demo mode: `/admin/overrides`.

## Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser and server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server | Public anon key; RLS still applies |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Qualification writes, audit inserts, and admin lookups |

Never commit real values. `.env.example` is the only env file in git.

## Apply migrations

No hosted Supabase project is created by this repo. After the owner provisions one:

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
```

Migrations live in `supabase/migrations` and should be applied in filename order. They enable RLS on every table, seed restricted states and the $50,000 minimum, create private `id-documents` and `call-recordings` buckets, and make `audit_logs` append-only.

## Architecture

- `config/program.ts` holds local defaults that match the database seed. Runtime loaders prefer `restricted_states` and `program_settings`.
- Qualification and cost-sheet math are pure functions in `lib/qualification` and `lib/cost-sheet`.
- Public form posts are validated with Zod on the server. PII is not written to the console.
- When Supabase is configured, the server uses the service role for public intake writes, then RLS governs authenticated reads: staff/admin see operational records, an ISO sees only their merchants, a merchant sees only their own file.
- `audit_logs` rejects updates and deletes in the database. Triggers record inserts and updates on PII tables.

## Scripts

```bash
npm run dev
npm run build
npm test
npm run lint
```

## Qualification rules

Every rule is a hard gate. Thresholds are configurable in `program_settings` and `restricted_states`.

- `$49,999` total listed debt declines; `$50,000` qualifies, unless another gate fails
- A declined merchant cannot open the plan sheet
- A later submission that matches EIN, business email, owner email, or owner identity hits the existing decline
- Only `admin` can override, and only with a written reason of sufficient length
