-- Row Level Security on every application table.
-- Roles: admin, staff, iso, merchant.
-- Public qualification writes go through the server with the service role.

create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_staff_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'staff')
  );
$$;

create or replace function public.current_iso_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.isos where profile_id = auth.uid();
$$;

create or replace function public.current_merchant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.merchants where profile_id = auth.uid();
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  assigned_role public.app_role;
begin
  assigned_role := coalesce(
    (new.raw_app_meta_data ->> 'role')::public.app_role,
    'merchant'
  );
  insert into public.profiles (id, role, email, full_name)
  values (
    new.id,
    assigned_role,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Enable RLS on every table
alter table public.profiles enable row level security;
alter table public.restricted_states enable row level security;
alter table public.program_settings enable row level security;
alter table public.iso_tier_definitions enable row level security;
alter table public.citadel_plan_tiers enable row level security;
alter table public.isos enable row level security;
alter table public.merchants enable row level security;
alter table public.merchant_entities enable row level security;
alter table public.merchant_bank_statement_addresses enable row level security;
alter table public.merchant_debts enable row level security;
alter table public.qualification_results enable row level security;
alter table public.plan_cost_sheets enable row level security;
alter table public.disclosure_versions enable row level security;
alter table public.disclosure_acceptances enable row level security;
alter table public.verbal_yes_records enable row level security;
alter table public.signer_verifications enable row level security;
alter table public.esign_packets enable row level security;
alter table public.reliant_accounts enable row level security;
alter table public.step_completions enable row level security;
alter table public.iso_commission_reports enable row level security;
alter table public.audit_logs enable row level security;

-- profiles
create policy profiles_select_own_or_staff
  on public.profiles for select
  using (id = auth.uid() or public.is_staff_or_admin());

create policy profiles_update_own_or_admin
  on public.profiles for update
  using (id = auth.uid() or public.current_app_role() = 'admin')
  with check (id = auth.uid() or public.current_app_role() = 'admin');

create policy profiles_admin_insert
  on public.profiles for insert
  with check (public.current_app_role() = 'admin');

-- config tables: readable by authenticated users; writable by admin
create policy restricted_states_read
  on public.restricted_states for select
  using (true);

create policy restricted_states_admin_write
  on public.restricted_states for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy program_settings_read
  on public.program_settings for select
  using (true);

create policy program_settings_admin_write
  on public.program_settings for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy iso_tier_definitions_read
  on public.iso_tier_definitions for select
  using (true);

create policy iso_tier_definitions_admin_write
  on public.iso_tier_definitions for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

create policy citadel_plan_tiers_read
  on public.citadel_plan_tiers for select
  using (true);

create policy citadel_plan_tiers_admin_write
  on public.citadel_plan_tiers for all
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

-- isos
create policy isos_staff_all
  on public.isos for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy isos_self_select
  on public.isos for select
  using (profile_id = auth.uid());

create policy isos_self_update
  on public.isos for update
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

-- merchants
create policy merchants_staff_all
  on public.merchants for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy merchants_iso_select
  on public.merchants for select
  using (iso_id = public.current_iso_id());

create policy merchants_self_select
  on public.merchants for select
  using (profile_id = auth.uid() or id = public.current_merchant_id());

create policy merchants_self_update
  on public.merchants for update
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid());

-- helper predicate via merchant ownership
create policy merchant_entities_staff_all
  on public.merchant_entities for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy merchant_entities_iso_select
  on public.merchant_entities for select
  using (
    exists (
      select 1 from public.merchants m
      where m.id = merchant_id and m.iso_id = public.current_iso_id()
    )
  );

create policy merchant_entities_merchant_select
  on public.merchant_entities for select
  using (merchant_id = public.current_merchant_id());

create policy merchant_bank_staff_all
  on public.merchant_bank_statement_addresses for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy merchant_bank_iso_select
  on public.merchant_bank_statement_addresses for select
  using (
    exists (
      select 1 from public.merchants m
      where m.id = merchant_id and m.iso_id = public.current_iso_id()
    )
  );

create policy merchant_bank_merchant_select
  on public.merchant_bank_statement_addresses for select
  using (merchant_id = public.current_merchant_id());

create policy merchant_debts_staff_all
  on public.merchant_debts for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy merchant_debts_iso_select
  on public.merchant_debts for select
  using (
    exists (
      select 1 from public.merchants m
      where m.id = merchant_id and m.iso_id = public.current_iso_id()
    )
  );

create policy merchant_debts_merchant_select
  on public.merchant_debts for select
  using (merchant_id = public.current_merchant_id());

create policy qualification_results_staff_all
  on public.qualification_results for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy qualification_results_iso_select
  on public.qualification_results for select
  using (
    exists (
      select 1 from public.merchants m
      where m.id = merchant_id and m.iso_id = public.current_iso_id()
    )
  );

create policy qualification_results_merchant_select
  on public.qualification_results for select
  using (merchant_id = public.current_merchant_id());

create policy plan_cost_sheets_staff_all
  on public.plan_cost_sheets for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy plan_cost_sheets_iso_select
  on public.plan_cost_sheets for select
  using (
    exists (
      select 1 from public.merchants m
      where m.id = merchant_id and m.iso_id = public.current_iso_id()
    )
  );

create policy plan_cost_sheets_merchant_select
  on public.plan_cost_sheets for select
  using (merchant_id = public.current_merchant_id());

-- later-phase tables
create policy disclosure_versions_read
  on public.disclosure_versions for select
  using (true);

create policy disclosure_versions_staff_write
  on public.disclosure_versions for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy disclosure_acceptances_staff_all
  on public.disclosure_acceptances for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy disclosure_acceptances_merchant_select
  on public.disclosure_acceptances for select
  using (merchant_id = public.current_merchant_id());

create policy disclosure_acceptances_iso_select
  on public.disclosure_acceptances for select
  using (
    exists (
      select 1 from public.merchants m
      where m.id = merchant_id and m.iso_id = public.current_iso_id()
    )
  );

create policy verbal_yes_staff_all
  on public.verbal_yes_records for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy verbal_yes_iso_select
  on public.verbal_yes_records for select
  using (
    exists (
      select 1 from public.merchants m
      where m.id = merchant_id and m.iso_id = public.current_iso_id()
    )
  );

create policy verbal_yes_merchant_select
  on public.verbal_yes_records for select
  using (merchant_id = public.current_merchant_id());

create policy signer_verifications_staff_all
  on public.signer_verifications for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy signer_verifications_merchant_select
  on public.signer_verifications for select
  using (merchant_id = public.current_merchant_id());

create policy esign_packets_staff_all
  on public.esign_packets for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy esign_packets_merchant_select
  on public.esign_packets for select
  using (merchant_id = public.current_merchant_id());

create policy reliant_accounts_staff_all
  on public.reliant_accounts for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy reliant_accounts_merchant_select
  on public.reliant_accounts for select
  using (merchant_id = public.current_merchant_id());

create policy step_completions_staff_all
  on public.step_completions for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy step_completions_iso_select
  on public.step_completions for select
  using (
    exists (
      select 1 from public.merchants m
      where m.id = merchant_id and m.iso_id = public.current_iso_id()
    )
  );

create policy step_completions_merchant_select
  on public.step_completions for select
  using (merchant_id = public.current_merchant_id());

create policy iso_commission_reports_staff_all
  on public.iso_commission_reports for all
  using (public.is_staff_or_admin())
  with check (public.is_staff_or_admin());

create policy iso_commission_reports_iso_select
  on public.iso_commission_reports for select
  using (iso_id = public.current_iso_id());

-- audit logs: staff/admin read only; inserts via triggers / service role
create policy audit_logs_staff_select
  on public.audit_logs for select
  using (public.is_staff_or_admin());

create policy audit_logs_insert_authenticated
  on public.audit_logs for insert
  with check (public.is_staff_or_admin());
