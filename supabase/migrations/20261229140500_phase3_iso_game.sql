-- ISO portal levels, badges, streaks, leaderboards, challenges, and perks.
-- Names, thresholds, and rewards are admin-editable. Commission math is unchanged.
-- New file only. Do not edit applied migrations.

alter table public.iso_tier_definitions
  add column if not exists display_name text;

update public.iso_tier_definitions set display_name = 'Rookie' where code = 'standard';
update public.iso_tier_definitions set display_name = 'Partner' where code in ('starting_offer', 'founding');
update public.iso_tier_definitions set display_name = 'Elite' where code = 'level_up';
update public.iso_tier_definitions set display_name = 'Legend' where code = 'level_up_max';

alter table public.isos
  add column if not exists display_name text;

update public.isos
set display_name = legal_name
where display_name is null;

insert into public.program_settings (key, value, description)
values
  ('iso_sound_default', 'false'::jsonb, 'ISO portal sound starts off. Each ISO can turn it on.'),
  ('iso_streak_week_starts_on', '"monday"'::jsonb, 'Weekly submission streak week start.'),
  ('iso_leaderboard_metrics', '["enrolled_debt","active_enrollments"]'::jsonb, 'Public leaderboard metrics. Display names only.')
on conflict (key) do nothing;

create table if not exists public.iso_badge_definitions (
  code text primary key,
  name text not null,
  description text not null,
  rule_type text not null,
  threshold numeric(14, 2),
  reward_text text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.iso_badge_awards (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null references public.isos (id),
  badge_code text not null references public.iso_badge_definitions (code),
  awarded_at timestamptz not null default now(),
  awarded_by uuid references public.profiles (id),
  reason text not null,
  source text not null check (source in ('automatic', 'manual')),
  unique (iso_id, badge_code)
);

create table if not exists public.iso_perks (
  code text primary key,
  name text not null,
  description text not null,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.iso_wheel_milestones (
  code text primary key,
  name text not null,
  rule_type text not null,
  threshold numeric(14, 2),
  is_active boolean not null default true
);

create table if not exists public.iso_wheel_spins (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null references public.isos (id),
  milestone_code text not null references public.iso_wheel_milestones (code),
  perk_code text not null references public.iso_perks (code),
  perk_name text not null,
  perk_description text not null,
  spun_at timestamptz not null default now(),
  unique (iso_id, milestone_code)
);

create table if not exists public.iso_challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  metric text not null check (metric in ('enrolled_debt', 'active_enrollments', 'submissions')),
  target numeric(14, 2) not null,
  reward_text text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table if not exists public.iso_notifications (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null references public.isos (id),
  kind text not null,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  animation_seen_at timestamptz
);

create table if not exists public.iso_weekly_submissions (
  iso_id uuid not null references public.isos (id),
  week_start date not null,
  submission_count integer not null default 0,
  primary key (iso_id, week_start)
);

insert into public.iso_badge_definitions (code, name, description, rule_type, threshold, reward_text, sort_order)
values
  ('first_referral', 'First referral', 'First merchant started from this ISO.', 'first_referral', 1, 'Listed on the ISO activity board', 1),
  ('first_enrollment', 'First enrollment', 'First referred merchant became active and paying.', 'first_enrollment', 1, 'Priority document review', 2),
  ('enrolled_100k', '$100K enrolled', 'Enrolled debt reached the configured amount.', 'enrolled_debt', 100000, 'Partner spotlight', 3),
  ('enrolled_500k', '$500K enrolled', 'Enrolled debt reached the configured amount.', 'enrolled_debt', 500000, 'Priority onboarding', 4),
  ('enrolled_1m', '$1M enrolled', 'Enrolled debt reached the configured amount.', 'enrolled_debt', 1000000, 'Swag pack', 5),
  ('training_certified', 'Training certified', 'Product training quiz completed.', 'training', 1, 'Level-up gate cleared', 6),
  ('active_5', '5 active', 'Five active paying enrollments.', 'active_count', 5, 'Challenge entry', 7),
  ('active_10', '10 active', 'Ten active paying enrollments.', 'active_count', 10, 'Elite track', 8),
  ('active_25', '25 active', 'Twenty-five active paying enrollments.', 'active_count', 25, 'Legend track', 9),
  ('zero_cancel_90', 'Clean quarter', 'No cancellations in the configured window.', 'zero_cancellations', 90, 'Retention badge', 10)
on conflict (code) do nothing;

insert into public.iso_perks (code, name, description)
values
  ('priority_onboarding', 'Priority onboarding', 'Text perk only. Staff schedules the next onboarding ahead of the standard queue.'),
  ('swag', 'Swag', 'Text perk only. Admin fulfills a swag item. No cash payout.'),
  ('featured_partner', 'Featured partner', 'Text perk only. Display name may be featured in ISO resources.')
on conflict (code) do nothing;

insert into public.iso_wheel_milestones (code, name, rule_type, threshold)
values
  ('first_enrollment_spin', 'First enrollment spin', 'first_enrollment', 1),
  ('elite_spin', 'Elite milestone spin', 'active_count', 10),
  ('legend_spin', 'Legend milestone spin', 'active_count', 20)
on conflict (code) do nothing;

insert into public.iso_challenges (title, description, metric, target, reward_text, starts_at, ends_at)
select
  'December enrollment push',
  'Reach the configured active-enrollment target before the month ends. Reward is a text perk, not cash.',
  'active_enrollments',
  3,
  'Priority onboarding',
  date_trunc('month', now()),
  (date_trunc('month', now()) + interval '1 month' - interval '1 second')
where not exists (select 1 from public.iso_challenges);

alter table public.iso_badge_definitions enable row level security;
alter table public.iso_badge_awards enable row level security;
alter table public.iso_perks enable row level security;
alter table public.iso_wheel_milestones enable row level security;
alter table public.iso_wheel_spins enable row level security;
alter table public.iso_challenges enable row level security;
alter table public.iso_notifications enable row level security;
alter table public.iso_weekly_submissions enable row level security;

create policy iso_badge_definitions_read on public.iso_badge_definitions
  for select using (true);
create policy iso_badge_definitions_admin on public.iso_badge_definitions
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy iso_badge_awards_own on public.iso_badge_awards
  for select using (iso_id = public.current_iso_id() or public.current_app_role() in ('admin', 'staff'));
create policy iso_badge_awards_admin on public.iso_badge_awards
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy iso_perks_read on public.iso_perks for select using (true);
create policy iso_perks_admin on public.iso_perks
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy iso_wheel_milestones_read on public.iso_wheel_milestones for select using (true);
create policy iso_wheel_milestones_admin on public.iso_wheel_milestones
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy iso_wheel_spins_own on public.iso_wheel_spins
  for select using (iso_id = public.current_iso_id() or public.current_app_role() = 'admin');
create policy iso_wheel_spins_admin on public.iso_wheel_spins
  for insert with check (public.current_app_role() = 'admin');

create policy iso_challenges_read on public.iso_challenges for select using (auth.uid() is not null);
create policy iso_challenges_admin on public.iso_challenges
  for all using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy iso_notifications_own on public.iso_notifications
  for select using (iso_id = public.current_iso_id() or public.current_app_role() = 'admin');
create policy iso_notifications_own_update on public.iso_notifications
  for update using (iso_id = public.current_iso_id())
  with check (iso_id = public.current_iso_id());
create policy iso_notifications_admin on public.iso_notifications
  for insert with check (public.current_app_role() = 'admin');

create policy iso_weekly_submissions_own on public.iso_weekly_submissions
  for select using (iso_id = public.current_iso_id() or public.current_app_role() in ('admin', 'staff'));

create or replace function public.iso_public_leaderboard(period text default 'all_time')
returns table (
  display_name text,
  enrolled_debt numeric,
  active_enrollments integer
)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(nullif(i.display_name, ''), i.legal_name) as display_name,
    coalesce(sum((
      select coalesce(sum(d.current_balance), 0)
      from public.merchant_debts d
      where d.merchant_id = m.id
    )) filter (
      where m.enrollment_status = 'active'
        and (
          period <> 'month'
          or coalesce(m.enrolled_at, m.updated_at) >= date_trunc('month', now())
        )
    ), 0) as enrolled_debt,
    coalesce(count(m.id) filter (
      where m.enrollment_status = 'active'
        and (
          period <> 'month'
          or coalesce(m.enrolled_at, m.updated_at) >= date_trunc('month', now())
        )
    ), 0)::integer as active_enrollments
  from public.isos i
  left join public.merchants m on m.iso_id = i.id
  group by i.id, i.display_name, i.legal_name
  order by enrolled_debt desc, active_enrollments desc, display_name;
$$;

revoke all on function public.iso_public_leaderboard(text) from public, anon;
grant execute on function public.iso_public_leaderboard(text) to authenticated;
