# Partner debt schedule

A partner lists each funder on their deal, one line each. Staff confirm each
line against the funding contract and take it into the file with one button.
Nothing a partner types reaches enrolled debt, the cost sheet, or fee math
until staff press that button.

## Where it lives

**Partner deal page.** Inside "A complete file", under the checklist: a
table of the funders listed so far, a total payoff and a total weekly
payment, and an add-a-funder form. A partner can remove a line until FinNova
takes it. A taken line shows "In the file" with the date. The checklist's
"Debt schedule" item counts as in when at least one funder is listed or a
schedule file is uploaded.

**Staff file page.** A block "From the partner" under Debts, shown only when
the partner listed something. Each line has one button, "Add to the file".
That copies it into `merchant_debts`: payoff becomes the current balance,
the original amount becomes the original balance, the payment is turned into
a weekly figure, and the type is working capital or secured. Staff change
the type and status afterwards the normal way.

## Fields

Funder, original amount (optional), payoff amount, payment amount, how often
(daily, weekly, every two weeks, monthly), secured, zero-balance letter on
hand. No free-text notes, so nothing sensitive lands here.

Weekly payment from frequency: daily counts five business days, weekly as
is, every two weeks halves, monthly multiplies by twelve and divides by
fifty-two.

## Data

Migration `20261231230000_partner_debt_schedule.sql` adds
`partner_debt_entries` with RLS: staff and admin see and manage all rows; a
partner reads, adds and removes rows on their own deals (ownership checked by
`iso_owns_merchant`), and cannot remove a row once `promoted_at` is set.
Every API write also checks ownership in code because the server uses the
admin client.

Audit: `iso.debt_entry.added`, `iso.debt_entry.removed`,
`debt.promoted_from_partner`.

## Routes

- `POST /api/iso/deals/[id]/debts` adds a line, `DELETE` removes one. Partner
  only, own deals only.
- `POST /api/staff/debts/promote` takes one line into the file. Admin, staff
  and team lead. A second press on the same line returns 409.

## Tested

- Unit: weekly conversion, totals, type on promotion, payment wording,
  checklist counting listed funders (vitest).
- Demo server: partner deal page desktop and phone, staff file page; add,
  promote, second press, partner remove after promotion, role checks by hand.
- Hosted e2e (CI): partner lists a funder; bad amounts and another partner's
  deal are refused; staff promote it and the debt row carries the right
  balance, original and weekly figure; second press is refused; the partner
  sees it taken and cannot remove it or promote anything.
