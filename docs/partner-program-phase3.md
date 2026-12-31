# Partner program, phase 3: follow-up emails and the team bell

Everything in this phase ships switched off. No email goes to any partner until an admin turns a switch on from Admin, Emails, and even then nothing sends until a business mailing address is set.

## What was built

**Six partner follow-up emails**, each its own switch on Admin, Emails, each with a Preview link that renders it with sample names and sends nothing:

| Email | When | Stops |
| --- | --- | --- |
| Welcome, day 0 | The moment a partner signs the agreement | at the first deal |
| Day 2 | 48 hours after signing: what a complete file looks like | at the first deal |
| Day 5 | 5 days after signing: who to send | at the first deal |
| Day 10 | 10 days after signing: your manager, one person one number | at the first deal |
| Never sent a deal | Weekly, starting 14 days after signing, to partners with no deal | when a deal arrives |
| Gone quiet | Every 10 days to partners whose last deal is more than 30 days old | when a deal arrives |

Every email is from FinNova, signed by the partner's manager with the manager's phone, and replies go to the manager's email. When no manager is assigned the email signs as the team and says the manager is being assigned.

**Send gates**, checked at send time for every partner follow-up, in this order. The reason an email did not go out is stored as the event status so Admin, Emails shows it:

1. The switch is on (`email_automations.paused = false`).
2. A mailing address is set (`NEXT_PUBLIC_FINNOVA_MAILING_ADDRESS`). Without it: `no_mailing_address`. The address goes in the footer. It must be a business mailing address, never a home address.
3. The unsubscribe link can be built (`CRON_SECRET` set). Without it: `no_unsubscribe_link`.
4. The address is not unsubscribed: `unsubscribed`.
5. The address is not a team member (admin or staff list, or a profile with a team role): `skipped_team`.
6. The address is not on the do-not-contact list or opted out: `blocked_do_not_contact`.
7. For the weekly and ten-day emails, no partner marketing email went to this address in the last 72 hours: `throttled`. The welcome series is one sequence, so days 0, 2, 5 and 10 do not wait on each other, but they count toward the gap for everything else.

**Weekly partner call card.** Set on Admin, Emails: weekday, time, https join link, one line. Hidden from partners and left out of every email until a day and time are set. Shows on the partner Home under the manager card.

**The team bell.** A bell in the staff and admin header with an unread count. Alerts: a partner signed the agreement, a partner sent their first deal, a partner wrote in on Messages. Read state is per person. Partners never see it. No email or text rides on an alert.

**No texts.** Nothing in this phase sends an SMS. If texting is ever built, it needs recorded consent per partner and STOP handling before the first message.

## Where it lives

- `lib/partners/follow-up.ts`: copy builders, due-date rules, the gap rule, the call card parser, the banned-phrase check.
- `lib/data/partner-mail.ts`: facts per partner, the welcome drip start, the hourly follow-up pass, the call card loader and saver.
- `lib/email/dispatch.ts`: `partnerMarketingBlock` (the gates), `replyTo` on sends, `lastEmailEventAt`.
- `lib/email/automations.ts`: the six events, `AUTOMATION_LABELS`, `emailPostalFooter()`.
- `lib/data/team-alerts.ts` and `components/team-bell.tsx`: the bell.
- `app/api/cron/scheduled-emails/route.ts`: queued partner emails get their copy at send time; the follow-up pass runs once a day at the partner mail hour (`iso_nudge_hour_utc`).
- Hooks: `app/api/iso/agreement/sign/route.ts` (welcome drip + bell), `app/api/iso/deals/route.ts` (first deal bell), `lib/data/iso-messages.ts` (message bell).
- `supabase/migrations/20261231220000_partner_program_phase3.sql`: six paused automation rows, the `partner_call_card` setting, `team_alerts` and `team_alert_reads` with RLS (staff and admin read; read marks are per person).

## Turning it on, in order

1. Set `NEXT_PUBLIC_FINNOVA_MAILING_ADDRESS` in Vercel to the business mailing address. Redeploy.
2. Assign every partner a manager on Managers and rates, with a booking link.
3. Open each Preview on Admin, Emails and read it as a partner would.
4. Switch on the welcome series first. Watch Admin, Emails after the next signing.
5. Switch on the weekly and ten-day emails once the welcome series has run clean for a week.

## Not built, on purpose

Points, streaks, daily goals, daily blasts, per-product pages, AI replies, texts. One email at a time, three days apart, from a person.
