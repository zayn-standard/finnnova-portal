-- Owner decisions 2026-12-29: ISO tiers, enrollment sequence, per-state rules.
-- New file only. Do not edit applied migrations.

-- ISO tier model
alter table public.isos
  add column if not exists founding_iso boolean not null default false,
  add column if not exists negotiated_starting_rate numeric(6, 4),
  add column if not exists negotiated_starting_rate_reason text,
  add column if not exists negotiated_starting_rate_by uuid references public.profiles (id),
  add column if not exists negotiated_starting_rate_at timestamptz,
  add column if not exists training_completed boolean not null default false,
  add column if not exists training_completed_at timestamptz,
  add column if not exists tier_held_until timestamptz,
  add column if not exists active_enrollment_count integer not null default 0;

alter table public.iso_tier_definitions
  add column if not exists active_enrollment_threshold integer,
  add column if not exists advertised_public boolean not null default false;

update public.iso_tier_definitions
set
  commission_rate = 0.1500,
  founding_slot_limit = null,
  advertised_public = true,
  notes = 'Public advertised standard rate. Starting offers are negotiated separately.',
  active_enrollment_threshold = 0
where code = 'standard';

update public.iso_tier_definitions
set
  commission_rate = 0.2000,
  founding_slot_limit = null,
  advertised_public = false,
  notes = 'Default negotiated starting offer. Admin may set a different starting rate per ISO. founding_iso is reporting only.',
  active_enrollment_threshold = 0
where code = 'founding';

update public.iso_tier_definitions
set
  commission_rate = 0.2500,
  level_up_threshold = 10,
  active_enrollment_threshold = 10,
  notes = 'Level-up at 10 active enrollments (enrolled and paying).'
where code = 'level_up';

insert into public.iso_tier_definitions (
  code, commission_rate, founding_slot_limit, level_up_threshold, active_enrollment_threshold, sort_order, notes, advertised_public
)
values
  ('starting_offer', 0.2000, null, null, 0, 2, 'Default starting offer rate. Not the public advertised rate.', false),
  ('level_up_max', 0.3000, null, 20, 20, 4, 'Current maximum level-up at 20 active enrollments. Threshold and rate stay configurable.', false)
on conflict (code) do update
set
  commission_rate = excluded.commission_rate,
  level_up_threshold = excluded.level_up_threshold,
  active_enrollment_threshold = excluded.active_enrollment_threshold,
  notes = excluded.notes;

update public.isos
set founding_iso = true
where tier_code = 'founding';

create table if not exists public.iso_tier_change_log (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null references public.isos (id),
  from_tier text,
  to_tier text not null,
  from_rate numeric(6, 4),
  to_rate numeric(6, 4) not null,
  active_enrollment_count integer not null default 0,
  reason text not null,
  changed_by uuid references public.profiles (id),
  changed_at timestamptz not null default now(),
  applies_going_forward boolean not null default true
);

create table if not exists public.iso_training_attempts (
  id uuid primary key default gen_random_uuid(),
  iso_id uuid not null references public.isos (id),
  score integer not null,
  passed boolean not null,
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Enrollment sequence and wire records
alter table public.merchants
  add column if not exists sales_closed_at timestamptz,
  add column if not exists citadel_setup_at timestamptz,
  add column if not exists outstanding_documents_cleared_at timestamptz,
  add column if not exists weekly_draw_set_at timestamptz;

alter table public.zoom_onboarding_calls
  add column if not exists host_name text;

create table if not exists public.wire_records (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id),
  status text not null check (status in ('expected', 'received')),
  amount numeric(14, 2) not null,
  wire_date date,
  reference text,
  purpose text,
  confirmed_by uuid references public.profiles (id),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Per-state program rules. WA/NJ/PA stay disallowed until compliance enables them.
create table if not exists public.state_program_rules (
  state_code char(2) primary key,
  allowed boolean not null default true,
  fee_rate numeric(6, 4),
  fee_rate_cap numeric(6, 4),
  license_required boolean not null default false,
  notes text,
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now()
);

insert into public.state_program_rules (state_code, allowed, fee_rate, fee_rate_cap, license_required, notes)
values
  ('WA', false, null, 0.15, true, 'Hard-blocked until compliance confirms state rules. Possible later enablement with a lower fee cap.'),
  ('NJ', false, null, null, true, 'Hard-blocked until compliance confirms state rules.'),
  ('PA', false, null, null, true, 'Hard-blocked until compliance confirms state rules.')
on conflict (state_code) do nothing;

insert into public.program_settings (key, value, description)
values
  ('public_advertised_iso_rate', '0.15'::jsonb, 'Rate advertised on the public ISO page.'),
  ('default_iso_offer_rate', '0.20'::jsonb, 'Default negotiated starting offer for a new ISO. Admin may set a different rate per ISO.'),
  ('iso_level_up_training_gate', 'true'::jsonb, 'When true, level-up applies only after ISO product training is completed.'),
  ('iso_tier_drop_grace_days', '90'::jsonb, 'If active enrollments drop, keep the current tier for this many days, then re-evaluate.'),
  ('iso_level_up_basis', '"active_enrollments"'::jsonb, 'Owner decision: active enrollments means enrolled and paying.'),
  ('wire_step_position', '"after_esign"'::jsonb, 'Default after e-sign until compliance/attorney approve collecting a wire on the closing call. Alternate: on_closing_call.'),
  ('outreach_start_rule', '"after_zoom_onboarding"'::jsonb, 'Owner decision: creditor outreach unlocks after Zoom onboarding completions, before the weekly draw.'),
  ('restricted_state_override_allowed', 'false'::jsonb, 'WA/NJ/PA stay hard-blocked until compliance confirms state rules.'),
  ('enrollment_sequence', '"sales_close_zoom_esign_wire_reliant_citadel_docs_outreach_weekly_draw"'::jsonb, 'Owner sequence with wire defaulting after e-sign.')
on conflict (key) do update
set value = excluded.value, description = excluded.description, updated_at = now();

update public.program_settings
set
  value = '10'::jsonb,
  description = 'Active enrollments required for the 25% level-up.'
where key = 'iso_level_up_deal_count';

-- New ISO rows start at the default offer rate unless admin already set a rate.
create or replace function public.assign_iso_tier()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  offer_rate numeric(6, 4);
begin
  if new.commission_rate is null then
    select coalesce((value #>> '{}')::numeric, 0.20)
      into offer_rate
    from public.program_settings
    where key = 'default_iso_offer_rate';
    new.commission_rate := coalesce(new.negotiated_starting_rate, offer_rate, 0.20);
  end if;
  if new.tier_code is null then
    new.tier_code := 'starting_offer';
  end if;
  if new.negotiated_starting_rate is null then
    new.negotiated_starting_rate := new.commission_rate;
  end if;
  return new;
end;
$$;

create or replace function public.protect_iso_privileges()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null
     and coalesce(public.current_app_role()::text, '') <> 'admin'
     and (
       new.tier_code is distinct from old.tier_code
       or new.commission_rate is distinct from old.commission_rate
       or new.agreement_on_file is distinct from old.agreement_on_file
       or new.w9_on_file is distinct from old.w9_on_file
       or new.ach_on_file is distinct from old.ach_on_file
       or new.status is distinct from old.status
       or new.profile_id is distinct from old.profile_id
       or new.referral_code is distinct from old.referral_code
       or new.founding_iso is distinct from old.founding_iso
       or new.negotiated_starting_rate is distinct from old.negotiated_starting_rate
       or new.training_completed is distinct from old.training_completed
       or new.tier_held_until is distinct from old.tier_held_until
     ) then
    raise exception 'ISO tier, rate, verification, training, and attribution fields are admin-only';
  end if;
  return new;
end;
$$;

alter table public.iso_tier_change_log enable row level security;
alter table public.iso_training_attempts enable row level security;
alter table public.wire_records enable row level security;
alter table public.state_program_rules enable row level security;

create policy iso_tier_change_log_admin_all
  on public.iso_tier_change_log for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');
create policy iso_tier_change_log_iso_select
  on public.iso_tier_change_log for select
  using (iso_id = public.current_iso_id());
create policy iso_tier_change_log_compliance_select
  on public.iso_tier_change_log for select
  using (public.current_app_role() = 'compliance');

create policy iso_training_attempts_admin_all
  on public.iso_training_attempts for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');
create policy iso_training_attempts_iso_select
  on public.iso_training_attempts for select
  using (iso_id = public.current_iso_id());

create policy wire_records_staff_all
  on public.wire_records for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());
create policy wire_records_merchant_select
  on public.wire_records for select
  using (merchant_id = public.current_merchant_id());
create policy wire_records_compliance_select
  on public.wire_records for select
  using (public.current_app_role() = 'compliance');

create policy state_program_rules_read
  on public.state_program_rules for select
  using (true);
create policy state_program_rules_admin_write
  on public.state_program_rules for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

revoke delete on public.wire_records, public.iso_tier_change_log from authenticated, anon;

drop policy if exists step_completions_merchant_insert on public.step_completions;
create policy step_completions_merchant_insert
  on public.step_completions for insert
  with check (
    merchant_id = public.current_merchant_id()
    and step_key in ('sales_close', 'plan_review', 'disclosures', 'esign')
  );

revoke execute on function public.protect_iso_privileges() from public, anon, authenticated;
revoke execute on function public.assign_iso_tier() from public, anon, authenticated;

create trigger wire_records_set_updated_at
before update on public.wire_records
for each row execute function public.set_updated_at();

create trigger iso_tier_change_log_append_only
before update or delete on public.iso_tier_change_log
for each row execute function public.prevent_append_only_mutation();
