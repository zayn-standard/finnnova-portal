-- Partner debt schedule: one row per funder, entered by the partner on their
-- own deal. Nothing here feeds enrolled debt or fee math. Staff promote a row
-- into merchant_debts with one click; the row then records which debt it
-- became and the partner can no longer change it.

create table if not exists public.partner_debt_entries (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  iso_id uuid not null references public.isos (id) on delete cascade,
  funder_name text not null check (char_length(funder_name) between 1 and 120),
  original_amount numeric(14, 2) check (original_amount is null or original_amount >= 0),
  payoff_amount numeric(14, 2) not null check (payoff_amount > 0),
  payment_amount numeric(14, 2) not null check (payment_amount >= 0),
  payment_frequency text not null check (payment_frequency in ('daily', 'weekly', 'biweekly', 'monthly')),
  secured boolean not null default false,
  zero_balance_letter boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  promoted_debt_id uuid references public.merchant_debts (id) on delete set null,
  promoted_at timestamptz,
  promoted_by uuid references public.profiles (id) on delete set null
);

create index if not exists partner_debt_entries_merchant_idx
  on public.partner_debt_entries (merchant_id, created_at);

create trigger partner_debt_entries_set_updated_at
before update on public.partner_debt_entries
for each row execute function public.set_updated_at();

alter table public.partner_debt_entries enable row level security;

-- Staff and admin see and manage every row.
drop policy if exists partner_debt_entries_staff_all on public.partner_debt_entries;
create policy partner_debt_entries_staff_all
  on public.partner_debt_entries for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

-- A partner reads the rows on their own deals.
drop policy if exists partner_debt_entries_iso_select on public.partner_debt_entries;
create policy partner_debt_entries_iso_select
  on public.partner_debt_entries for select
  using (iso_id = public.current_iso_id() and public.iso_owns_merchant(merchant_id));

-- A partner adds rows to their own deals.
drop policy if exists partner_debt_entries_iso_insert on public.partner_debt_entries;
create policy partner_debt_entries_iso_insert
  on public.partner_debt_entries for insert
  with check (
    iso_id = public.current_iso_id()
    and public.iso_owns_merchant(merchant_id)
    and promoted_debt_id is null
    and promoted_at is null
    and promoted_by is null
  );

-- A partner removes a row only until FinNova takes it into the file.
drop policy if exists partner_debt_entries_iso_delete on public.partner_debt_entries;
create policy partner_debt_entries_iso_delete
  on public.partner_debt_entries for delete
  using (iso_id = public.current_iso_id() and public.iso_owns_merchant(merchant_id) and promoted_at is null);
