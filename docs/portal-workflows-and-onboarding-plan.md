# FinNova portal: how it works today, and the all-in-portal onboarding plan

Written Dec 31, 2026 from the code on `main`. Nothing here is a guess about the program itself; where I need a decision or a document from Zayn it is marked **NEED**.

## 1. The button bug, found

Production audit log, Dec 30:

| Time (UTC) | Button | What happened |
|---|---|---|
| 21:21:33 to 21:21:38 | Save payout details | Written 11 times in 5 seconds |
| 21:32:42 to 21:32:46 | Submit the deal | 8 merchant rows created from one deal |
| 01:47 to 01:51 (Ibby) | Save and continue, I agree and sign, Save W-9 | Each written 2 to 3 times |

Cause: 40-plus buttons across the portal fired a request and gave no sign anything was happening. Each page load on Vercel also re-runs the auth lookups, so a click took 2 to 5 seconds to show any change. People press again. Every press went through.

Fix in PR 29: one shared guarded action. A pressed button shows a spinner and locks, a second press is ignored, success shows a check mark and the page refreshes once, failure shows the reason. The deal route also treats a repeat of the same partner plus merchant email inside ten minutes as one deal.

## 2. Workflows as they are today

### Partner (ISO / broker)
1. `/iso/apply` creates the login and the partner record at 15%.
2. Onboarding, in order, no skipping: company, book of business, agreement (signed in the portal, PDF emailed), W-9 (typed and encrypted, or uploaded), payout account (encrypted), paid explainer, done.
3. `/iso/dashboard`: meters, level ladder, wheel spin at first enrollment, spiffs, leaderboard, referral link `/r/CODE`.
4. `/iso/deals/new`: creates a merchant file in "started" and emails the owner a link to `/qualify`.
5. `/iso/files`, `/iso/commissions` (CSV and PDF statements), `/iso/resources` (training quiz).

Gaps found: a submitted deal and the owner's own `/qualify` answers create two separate files unless the referral cookie is present; signed partner agreements do not show on the partner's Files page; estimated debt and notes typed on the deal form are not saved.

### Merchant
1. Public `/qualify` collects business, owner, debts, consent, and produces the plan page. No account is created.
2. The owner has to find the login page on their own. The account links to the file by email on first verified login.
3. `/merchant` shows the 10 enrollment steps, but only one step (disclosures) is the merchant's to complete. The other nine are staff-only and most ask staff to type things the merchant already knows or has already done.
4. Documents: one upload box, no list of what was uploaded.
5. E-sign: the signing link arrives by email; the portal only says "check your email". When the envelope completes, the enrollment step does not complete itself. Staff download the signed PDF and re-upload it into step 6.
6. Payments: the weekly ledger appears only once the file is active. There are no wire instructions anywhere.
7. Offers, concerns, cancellation request (cancellation takes effect immediately on request).

### Staff and admin
- `/staff`: meters, needs-a-hand, latest moves, file board.
- `/staff/merchants/[id]`: complete steps, quote, mark payment cleared or returned, schedule a payment, assign a negotiator, move a debt to negotiation, tasks, notes, status, outreach, legal events.
- Admin: leads, state review (read-only), deal calculator, e-sign, ISO rates, ISO agreements, ISO game, spiffs, commissions, overrides, program settings, videos, email automations.

Gaps found and fixed in PR 29: staff nav linked to two pages staff were redirected away from; "Mark payout paid" never said which partner it paid; four API routes reported success when the database write had failed; the admin tier label could flip back to "starting offer" on the next re-evaluation.

Gaps found, not yet fixed: state review has no approve button; nothing in the code assigns an attorney, so `/attorney` is always empty; no way to update a complaint's status; offer presentation sends no email to the merchant.

### Negotiator, compliance, attorney
Offer flow: negotiator saves a draft, presents it, merchant approves or declines in `/merchant`, compliance approves, then accept once settlement funds cover it. Legal events and retention flags live on `/compliance`. Nothing emails anyone at any step.

## 3. Target: the merchant does the whole thing in the portal

The principle: every step a merchant can do themselves, they do in the portal; every step that needs a human stays visible to the merchant with "who has it" and "what happens next".

| # | Step | Who | How it works in the portal |
|---|---|---|---|
| 1 | Qualify | merchant | Same `/qualify`, then an account is created on the spot and the plan page becomes the first screen inside `/merchant`. The partner's referral is attached automatically. |
| 2 | Review the plan and cost sheet | merchant | Cost sheet renders in the portal with the 5-business-day cancellation right in plain sight. |
| 3 | Disclosures | merchant | Already in the portal. Stays. |
| 4 | Verify the signer | merchant | Upload government ID and type name, title, ownership percent. Staff review it with Approve or Ask again. |
| 5 | Sign the agreement | merchant | The in-house e-sign opens inside `/merchant`, no email hop. When the envelope completes, the enrollment step completes itself and the signed PDF lands in the merchant's Documents. |
| 6 | Payment setup | merchant | Choose weekly debit day, enter the business bank account for the weekly ACH, read and accept the ACH authorization. |
| 7 | Fund the account | merchant | A Wire instructions card: bank, routing, account, beneficiary, memo format, and "what to expect after you send it". Merchant marks "I sent the wire" with amount and date; staff confirm receipt. |
| 8 | Outstanding documents | merchant | A checklist with an upload slot per item (bank statements, debt statements, articles). Each item shows received or still needed. |
| 9 | Onboarding call | staff | Merchant books from the portal; staff mark done. |
| 10 | Active | both | Debt dashboard: each debt, its status, offers to approve, the weekly ledger, the settlement fund balance, and documents. |

Staff keep: verbal yes recording, signer approval, Reliant account confirmation, wire receipt confirmation, the call.

### What I need from Zayn to build it

**NEED documents (the portal can't invent these):**
1. The merchant enrollment agreement, final text approved by Montague. Today the e-sign sends whatever PDF staff upload. For self-serve signing it needs a fixed template with the merge fields (business, owner, enrolled debt, fee, weekly payment).
2. The ACH authorization text for the weekly debit.
3. Wire instructions: whose account the merchant wires to (Reliant FBO account per merchant, or one FinNova receiving account), the routing and account numbers, beneficiary name and address, and the memo format. These will live in environment variables or an admin setting, never in code.
4. The outstanding-documents checklist: exactly which documents every file needs.
5. The signer verification standard: what ID is acceptable and who reviews it.
6. Reliant: do they have an API or a file-based process for opening accounts and reporting balances? Without it the "settlement fund" number stays staff-typed.

**NEED decisions:**
- Should cancellation requests cancel immediately (today) or go to a staff review queue?
- Do offers presented to the merchant trigger an email and a text? Today nothing goes out.
- Is the Zoom onboarding call required before signing, or after? Today it sits before e-sign.

### Order of work once the documents arrive
1. Account at qualify time plus auto-complete the e-sign step (removes the biggest manual hop).
2. Merchant-side signer verification and ACH setup.
3. Wire instructions card plus "I sent it" confirmation.
4. Documents checklist.
5. Debt dashboard polish and offer notifications.
