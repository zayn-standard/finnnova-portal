-- ISO cash spiffs and scheduled partner emails. Repo migration only.
-- Do not apply to the hosted database until Zayn approves it.
--
-- A spiff is a cash bonus earned when an ISO's referred files enroll in
-- volume inside one calendar month. Awards are detected automatically,
-- then reviewed and marked paid by an admin. Nothing here changes
-- commission math. The scheduled partner emails start paused.

create table if not exists public.iso_spiff_rules (
  code text primary key,
  name text not null,
  description text not null,
  metric text not null check (metric in ('enrolled_files_month')),
  threshold integer not null check (threshold > 0),
  amount numeric(14, 2) not null check (amount >= 0),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.iso_spiff_awards (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null references public.isos (id) on delete cascade,
  rule_code text not null references public.iso_spiff_rules (code),
  period_month date not null,
  qualifying_count integer not null,
  amount numeric(14, 2) not null,
  status text not null default 'earned'
    check (status in ('earned', 'approved', 'paid', 'voided')),
  earned_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles (id),
  reviewed_at timestamptz,
  paid_at timestamptz,
  payout_reference text,
  notes text,
  animation_seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (iso_id, rule_code, period_month)
);

create index if not exists iso_spiff_awards_iso_id_idx on public.iso_spiff_awards (iso_id);
create index if not exists iso_spiff_awards_status_idx on public.iso_spiff_awards (status);

insert into public.iso_spiff_rules (code, name, description, metric, threshold, amount, sort_order, is_active)
values (
  'monthly_10',
  'Ten in a month',
  'Ten referred files enroll and stay active inside one calendar month.',
  'enrolled_files_month',
  10,
  1000.00,
  10,
  true
)
on conflict (code) do nothing;

alter table public.iso_spiff_rules enable row level security;
alter table public.iso_spiff_awards enable row level security;

revoke all on public.iso_spiff_rules from anon;
revoke all on public.iso_spiff_awards from anon, authenticated;

create policy iso_spiff_rules_read on public.iso_spiff_rules
  for select using (auth.uid() is not null);
create policy iso_spiff_rules_admin on public.iso_spiff_rules
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy iso_spiff_awards_own on public.iso_spiff_awards
  for select using (iso_id = public.current_iso_id() or public.current_app_role() in ('admin', 'staff'));
create policy iso_spiff_awards_admin on public.iso_spiff_awards
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

grant select on public.iso_spiff_rules to authenticated;
grant select on public.iso_spiff_awards to authenticated;

-- Scheduled partner emails. Paused until an admin turns each one on.
insert into public.email_automations (event_name, paused) values
  ('iso.nudge', true),
  ('iso.weekly_summary', true),
  ('iso.spiff_earned', true)
on conflict (event_name) do nothing;

insert into public.program_settings (key, value, description)
values
  ('iso_nudge_days', '["mon","wed","fri","sat","sun"]'::jsonb,
   'Days the partner reminder email goes out. Monday sends the weekly summary instead.'),
  ('iso_nudge_hour_utc', '14'::jsonb,
   'UTC hour the partner emails go out. 14 is 9 a.m. Eastern in winter, 10 a.m. in summer.')
on conflict (key) do nothing;
