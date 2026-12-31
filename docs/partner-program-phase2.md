# Partner program, Phase 2: the team desk

Everything the FinNova team uses to look after partners. Built on the Phase 1 tables; nothing here is visible to a partner except the manager's booking link and the complete-file checklist on their own deal page.

## Decisions carried in

- Zayn runs the desk alone until two to five files are enrolled and ads are running. The desk works with one manager (him) or none, and scales to more with one button on Managers and rates.
- Nothing on the complete-file checklist blocks a submission. The deal comes in, the list shows what is missing, and the manager collects the rest on the booked call.
- Moving a partner between managers, and changing a partner's login email, are a lead's call: admin or team lead only. Logging calls is for every staff member.

## What shipped

**Partners (`/staff/partners`).** One table, segmented: New (signed up in the last 14 days, no deal), Never sent (older, no deal), Active (a deal in the last 30 days), Gone quiet (had deals, none in 30 days), Unresponsive (five unanswered attempts in a row). Columns: partner, manager, last contact, deals sent, enrolled, next step. A manager lands on their own partners; Everyone shows all.

**Partner page (`/staff/partners/[id]`).** Everything on one partner: segment, manager, last and next touch, company details, signup source, level and rate, agreement, W-9 and payout status, every deal with its stage and what is in the file, and the full contact history. Log a touch from here. Admin or team lead can fix the phone or email (an email change moves their login too, with a warning before saving) and move the partner to another manager from a name list, with a yes first. Every change lands in the contact log and the audit log.

**Call list (`/staff/calls`).** Today's partners to call, per manager. New partners first, then never sent, then quiet, then active. A partner who sent a deal in the last 14 days is left off. Each card has the number to dial and the outcome buttons. Logging an outcome schedules the next touch:

| Outcome | Next touch |
| --- | --- |
| Answered or booked, New or Never sent | 14 days |
| Answered or booked, Active | 21 days |
| Answered or booked, Gone quiet | 30 days |
| No answer or voicemail | 2 days, and the streak counts. Five in a row marks the partner unresponsive for 30 days. |
| Not interested | 90 days |

**Scoreboard (`/staff/scoreboard`).** By manager and month: new partners assigned, calls logged, conversations (answered or booked), deals sent by their partners, and enrollments in that month.

**Managers and rates (`/admin/isos`).** Renamed from Partners. Managers now take a booking link; partners see a Book a call button on Home when it is set.

**Partner deal page.** A "complete file" section: application, bank statements, funding contracts, debt schedule, each marked in or missing with what to send. Funding contracts is a new upload type.

## Data

Migration `20261231180000_partner_program_phase2.sql`:

- `partner_contacts` (staff only, RLS): kind (call, text, email, note, edit, reassign), outcome, note, occurred_at, next_contact_at, manager and actor.
- `isos`: last_contact_at, next_contact_at, no_answer_streak, unresponsive_at. Written by the server only; the privilege trigger now also blocks partners from changing these, their manager, or their email.
- `partner_managers.booking_url`.
- Partners may insert `funding_contracts` documents on their own deals.

## Still to decide

- Where a structured debt schedule lives. Today partners upload it as a file. Per-funder entry (funder, original amount, payoff, payment and frequency, secured or unsecured, zero-balance letters) would need its own table or careful reuse of the negotiator's debt table, which drives enrolled debt and fee math. Proposal: a partner-entered table that staff promote into the negotiator table on the first call.
- Whether the daily call list should also notify the manager in the portal bell. Built OFF; Phase 3.

## Tested locally

- Unit: segments, scheduling, call list order and skips, scoreboard math, checklist (vitest).
- Demo server: every new page renders for admin, staff and team lead on desktop and phone; no page errors.
- Hosted e2e (CI): staff logs a call and the next touch is scheduled; staff cannot reassign or edit email (403); team lead can, and it lands in the contact log and audit log; a partner is redirected from the desk and refused by its API.
