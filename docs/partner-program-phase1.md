# Partner program, Phase 1

Decisions taken with Zayn on Dec 31, 2026, and the one paper change he owes.

## Decisions

- **Pay ladder is final at 15 / 20 / 25 / 30.** Standard partners start at 15%, Founding at 20%, every partner climbs to 25% at 10 active deals and 30% at 20. The portal already does this. Nothing in code changes the rates.
- **A partner is active the moment they sign.** W-9 and payout details are needed before the first payout, never before the first deal. They live under the partner's name menu and as a to-do on Home until done.
- **Leaderboard is hidden from the partner menu.** The brief says partners never see other partners' names. The page still exists; nothing links to it.
- **Emails stay off.** Nothing new sends in Phase 1. Where a message belongs later, the code carries a one-line comment naming the Phase 3 event.

## Paper change for Montague (Zayn sends this; code does not touch the agreement)

The signed ISO Referral Partner Agreement, section 5.2, reads: "The ISO Rate in Schedule A applies to every Enrolled Deal attributed to ISO. The rate does not change based on the number of deals enrolled or the amount of enrolled debt. Any change to ISO's tier or rate must be in a written amendment signed by both Parties."

The portal raises a partner's rate automatically at 10 and 20 active deals, which that sentence rules out. Suggested replacement for 5.2, for Montague to review and word properly:

> 5.2 **Tiers and performance increases.** FinNova assigns each ISO a starting tier, recorded in Schedule A: Founding (20%) or Standard (15%). In addition, FinNova will increase the ISO Rate as follows, measured on the number of Enrolled Deals attributed to ISO that are active and paying on the last day of a calendar month: 25% when ten (10) or more such deals are active; 30% when twenty (20) or more such deals are active. An increase applies to Collected Fees received on and after the first day of the following month, on all Enrolled Deals attributed to ISO. If the count later falls below a threshold, FinNova may, after ninety (90) days' notice, return the ISO Rate to the highest tier the count still supports, but never below the starting rate in Schedule A. FinNova may change the thresholds or percentages for future increases on thirty (30) days' written notice; a change never lowers a rate already earned. Any other change to ISO's rate must be in a written amendment signed by both Parties.

Open points for Montague: whether existing signed partners need a counter-signature or a notice, and whether the portal's 90-day hold should match the agreement's wording exactly (today the portal holds a tier for 90 days after a drop).

## Answered Dec 31, 2026

- **Partner managers:** none for now. Two partners are signed up (Ibby and one more) and Zayn handles that flow himself until two to five files are enrolled and ads are running. He is the only manager until then; he adds himself on the Partners admin page once the migration is live.
- **Importing partners:** no list to import.

## Carried into Phase 2 from Zayn's Dec 31 notes

- Add a manager with one button; new partners auto-assign so every manager stays even (built in Phase 1).
- Reassign a partner to another manager from a name list, with a yes first (planned in Phase 2). Zayn's case: a partner hears one pitch and wants to work with Jana or Victor instead.
- Each manager has a booking link; partners book a call when they have a file.
- A complete file: application, last four months of bank statements, every funding contract, and a full debt schedule with funder name, original amount, payoff amount, zero-balance letters where they exist, payment amount and frequency, secured or unsecured. Partners can upload these on the deal page today (bank statements, debt schedule, other). Phase 2 adds the full checklist with per-item status and the structured debt schedule. Missing items never block a submission; they show as "what's missing".

## What shipped in Phase 1 (branch claude/partner-phase1-1798721008)

- Menu: Home, My deals, Earnings, Tools, Messages. Profile, W-9 and Payout info live under the partner's name. "Submit a deal" is at the top of every page on phone and desktop.
- Signup: a typo never clears the form; an existing email gets a sign-in and reset link; the login and partner record are created together or not at all; a partner is active the moment they sign; W-9 and payout block payouts only; new partners rotate to the next active partner manager; signup source is saved.
- Home: to-dos (hidden when done), referral link + copy + QR, four numbers, latest deals, partner manager card, tier and what is left to the next one. The wheel, badges, challenges and leaderboard came off Home. A five-step tour shows on first sign-in and can be skipped.
- Deals: short form with a consent checkbox; the emailed client link carries the partner's code; a client who finishes on their own, or saves and finishes on another device, is still credited; possible duplicates are flagged to staff and credit never moves on its own.
- My deals and deal pages: plain stage, what is missing, who has the next step, last update, polite decline reason, document upload, message thread.
- Earnings: per deal fees collected, share, paid, still to come (labelled estimate); monthly statements as CSV or PDF; a tier button can never lower a negotiated rate.
- Tools: who is a fit, three questions, one-page flyer PDF with the partner's details and QR, copy-ready texts, emails and posts, embeddable website form, training video slots.
- Messages: partner to FinNova, general or per deal; staff inbox at Partner messages.
- Admin: Partners page now has the partner managers list (add, pause, rotation order).

## Tested locally

Type check, lint and 163 unit tests pass. Every new page loads in demo mode for partner, staff and admin. Screenshots checked on desktop and phone. Nothing sends email: the deal invite is gated on the "merchant stage" switch, which is off, and the statement download no longer queues mail.

The hosted-database tests (phone signup end to end, duplicate email twice, client finishing on another device, WA/NJ/PA and under $50,000 blocks, Partner A cannot open Partner B's deal, files, messages or statement) run in CI against a fresh database with this migration applied. The migration has not touched the live database.
