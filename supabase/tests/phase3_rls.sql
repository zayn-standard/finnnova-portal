-- Role-boundary checks for Phase 3. Run after all migrations on a local database.
-- Each assertion raises if the boundary fails.

create or replace function pg_temp.assert_true(ok boolean, message text)
returns void
language plpgsql
as $$
begin
  if not ok then
    raise exception 'RLS assertion failed: %', message;
  end if;
end;
$$;

-- Seed identities. Profile rows are created by the auth trigger when present,
-- then roles are set by the table owner.
insert into auth.users (id, email, raw_app_meta_data)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'admin@example.com', '{"role":"admin"}'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'staff@example.com', '{"role":"staff"}'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'iso@example.com', '{"role":"iso"}'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'merchant@example.com', '{"role":"merchant"}'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'negotiator@example.com', '{"role":"negotiator"}'),
  ('ffffffff-ffff-4fff-8fff-ffffffffffff', 'compliance@example.com', '{"role":"compliance"}'),
  ('99999999-9999-4999-8999-999999999999', 'other-merchant@example.com', '{"role":"merchant"}')
on conflict (id) do nothing;

update public.profiles set role = 'admin' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
update public.profiles set role = 'staff' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
update public.profiles set role = 'iso' where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
update public.profiles set role = 'merchant' where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
update public.profiles set role = 'negotiator' where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
update public.profiles set role = 'compliance' where id = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
update public.profiles set role = 'merchant' where id = '99999999-9999-4999-8999-999999999999';

insert into public.isos (id, profile_id, legal_name, email, referral_code, tier_code, commission_rate, agreement_on_file, w9_on_file, ach_on_file, status)
values (
  '11111111-1111-4111-8111-111111111111',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'Demo ISO',
  'iso@example.com',
  'FOUNDING1',
  'founding',
  0.20,
  true, true, true, 'active'
)
on conflict (id) do nothing;

insert into public.merchants (id, profile_id, iso_id, legal_business_name, business_email, enrollment_status, assigned_negotiator_id)
values
  (
    '33333333-3333-4333-8333-333333333333',
    'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    '11111111-1111-4111-8111-111111111111',
    'Harbor Demo LLC',
    'merchant@example.com',
    'active',
    'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
  ),
  (
    '44444444-4444-4444-8444-444444444444',
    '99999999-9999-4999-8999-999999999999',
    null,
    'Other Merchant LLC',
    'other@example.com',
    'active',
    null
  )
on conflict (id) do nothing;

insert into public.merchant_debts (id, merchant_id, debt_type, funder_name, current_balance, weekly_payment)
values
  ('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee1', '33333333-3333-4333-8333-333333333333', 'working_capital', 'Demo Funder', 50000, 900),
  ('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee2', '44444444-4444-4444-8444-444444444444', 'loan', 'Other Funder', 60000, 1000)
on conflict (id) do nothing;

insert into public.merchant_bank_statement_addresses (
  merchant_id, bank_name, account_last4, address_line1, city, state, zip
) values (
  '33333333-3333-4333-8333-333333333333', 'Demo Bank', '1234', '1 Main', 'Miami', 'FL', '33101'
);

insert into public.merchant_tasks (merchant_id, title, status)
values ('33333333-3333-4333-8333-333333333333', 'Internal chase', 'open');

insert into public.merchant_alerts (merchant_id, alert_type, message, status)
values ('33333333-3333-4333-8333-333333333333', 'nsf', 'Internal alert', 'open');

insert into public.weekly_payments (merchant_id, scheduled_for, amount, status)
values ('33333333-3333-4333-8333-333333333333', '2026-12-29', 900, 'scheduled');

insert into public.disclosure_versions (disclosure_key, version, title, body)
values ('enrollment', 'rls-test', 'DRAFT', 'body')
on conflict (disclosure_key, version) do nothing;

-- Hardening grants from the latest migration, checked before the test harness
-- re-grants table writes for the rest of the role-boundary cases.
select pg_temp.assert_true(
  not has_table_privilege('anon', 'public.iso_merchant_summaries', 'SELECT')
  and not has_table_privilege('anon', 'public.iso_merchant_summaries', 'INSERT')
  and not has_table_privilege('anon', 'public.iso_merchant_summaries', 'UPDATE')
  and not has_table_privilege('anon', 'public.iso_merchant_summaries', 'DELETE'),
  'anon must have no privileges on iso_merchant_summaries'
);
select pg_temp.assert_true(
  has_table_privilege('authenticated', 'public.iso_merchant_summaries', 'SELECT')
  and not has_table_privilege('authenticated', 'public.iso_merchant_summaries', 'INSERT')
  and not has_table_privilege('authenticated', 'public.iso_merchant_summaries', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.iso_merchant_summaries', 'DELETE'),
  'authenticated must have select-only access to iso_merchant_summaries'
);
select pg_temp.assert_true(
  not has_function_privilege('anon', 'public.current_app_role()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.current_iso_id()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.current_merchant_id()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.is_compliance_or_admin()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.is_negotiator()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.is_staff_or_admin()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.negotiator_assigned_to(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.iso_public_leaderboard(text)', 'EXECUTE'),
  'anon must not execute role helper or leaderboard functions'
);
select pg_temp.assert_true(
  has_function_privilege('authenticated', 'public.current_app_role()', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.current_iso_id()', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.current_merchant_id()', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.is_staff_or_admin()', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.iso_public_leaderboard(text)', 'EXECUTE'),
  'authenticated must keep execute on role helpers and the leaderboard'
);
select pg_temp.assert_true(
  (
    select qual from pg_policies
    where schemaname = 'public' and policyname = 'profiles_select_own_or_staff'
  ) like '%SELECT auth.uid()%',
  'profiles_select_own_or_staff must wrap auth.uid() in a subselect'
);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke insert, update, delete, truncate, references, trigger
  on public.iso_merchant_summaries from authenticated;
grant select on public.iso_merchant_summaries to authenticated;

-- Merchant cannot escalate own role.
set role authenticated;
select set_config('request.jwt.claim.sub', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', false);
do $$
begin
  begin
    update public.profiles set role = 'admin' where id = auth.uid();
    raise exception 'merchant role escalation was allowed';
  exception
    when others then
      if sqlerrm = 'merchant role escalation was allowed' then
        raise;
      end if;
  end;
end
$$;

-- ISO cannot raise own commission rate.
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', false);
do $$
begin
  begin
    update public.isos set commission_rate = 0.99 where profile_id = auth.uid();
    raise exception 'ISO rate change was allowed';
  exception
    when others then
      if sqlerrm = 'ISO rate change was allowed' then
        raise;
      end if;
  end;
end
$$;

-- ISO cannot read debts, bank addresses, or the other merchant summary.
select pg_temp.assert_true(
  (select count(*) from public.merchant_debts) = 0,
  'ISO must not read debt rows'
);
select pg_temp.assert_true(
  (select count(*) from public.merchant_bank_statement_addresses) = 0,
  'ISO must not read bank addresses'
);
select pg_temp.assert_true(
  (select count(*) from public.iso_merchant_summaries) = 1,
  'ISO sees only own merchant summary'
);
select pg_temp.assert_true(
  (select count(*) from public.merchants) = 0,
  'ISO must not read full merchant rows'
);
select pg_temp.assert_true(
  (select count(*) from public.weekly_payments) = 0,
  'ISO must not read weekly payment rows'
);

-- Merchant cannot read internal tasks or alerts, or another merchant.
select set_config('request.jwt.claim.sub', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', false);
select pg_temp.assert_true(
  (select count(*) from public.merchant_tasks) = 0,
  'merchant must not read internal tasks'
);
select pg_temp.assert_true(
  (select count(*) from public.merchant_alerts) = 0,
  'merchant must not read internal alerts'
);
select pg_temp.assert_true(
  (select count(*) from public.merchants) = 1,
  'merchant sees only own file'
);

-- Staff cannot insert a payout batch.
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', false);
do $$
begin
  begin
    insert into public.commission_payout_batches (iso_id, period_start, period_end, amount, status)
    values ('11111111-1111-4111-8111-111111111111', '2026-12-01', '2026-12-31', 10, 'pending');
    raise exception 'staff payout write was allowed';
  exception
    when others then
      if sqlerrm = 'staff payout write was allowed' then
        raise;
      end if;
  end;
end
$$;

-- Staff cannot hard-delete a merchant.
do $$
begin
  begin
    delete from public.merchants where id = '33333333-3333-4333-8333-333333333333';
    raise exception 'staff hard delete was allowed';
  exception
    when others then
      if sqlerrm = 'staff hard delete was allowed' then
        raise;
      end if;
  end;
end
$$;

-- Staff cannot insert a disclosure acceptance for a merchant.
do $$
declare
  version_id uuid;
begin
  select id into version_id from public.disclosure_versions where version = 'rls-test';
  begin
    insert into public.disclosure_acceptances (merchant_id, disclosure_version_id)
    values ('33333333-3333-4333-8333-333333333333', version_id);
    raise exception 'staff disclosure acceptance was allowed';
  exception
    when others then
      if sqlerrm = 'staff disclosure acceptance was allowed' then
        raise;
      end if;
  end;
end
$$;

-- Merchant can insert own disclosure acceptance.
select set_config('request.jwt.claim.sub', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', false);
insert into public.disclosure_acceptances (merchant_id, disclosure_version_id)
select '33333333-3333-4333-8333-333333333333', id
from public.disclosure_versions
where version = 'rls-test';

-- Negotiator sees assigned debt and not the unassigned merchant debt.
select set_config('request.jwt.claim.sub', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', false);
select pg_temp.assert_true(
  (select count(*) from public.merchant_debts) = 1,
  'negotiator sees only assigned debts'
);

-- Compliance can read merchant files and audit-related consent rows.
select set_config('request.jwt.claim.sub', 'ffffffff-ffff-4fff-8fff-ffffffffffff', false);
select pg_temp.assert_true(
  (select count(*) from public.merchants) = 2,
  'compliance can read merchant files'
);

-- ISO cannot change negotiated starting rate or training flag.
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', false);
do $$
begin
  begin
    update public.isos set negotiated_starting_rate = 0.99 where profile_id = auth.uid();
    raise exception 'ISO negotiated rate change was allowed';
  exception
    when others then
      if sqlerrm = 'ISO negotiated rate change was allowed' then
        raise;
      end if;
  end;
end
$$;

-- WA stays blocked in state program rules. Unlisted states start in review.
reset role;
select pg_temp.assert_true(
  (select allowed from public.state_program_rules where state_code = 'WA') = false
  and (select status from public.state_program_rules where state_code = 'WA') = 'blocked',
  'WA must stay blocked'
);
select pg_temp.assert_true(
  (select count(*) from public.state_program_rules) = 51,
  'all 50 states and DC have a program rule'
);
select pg_temp.assert_true(
  (select status from public.state_program_rules where state_code = 'FL') = 'needs_review',
  'FL starts in needs_review'
);
select pg_temp.assert_true(
  (select fee_collection_enabled from public.state_program_rules where state_code = 'FL') = false,
  'fee collection starts off'
);

select set_config('request.jwt.claim.sub', '', false);
update public.merchants
set business_state = 'FL', owner_state = 'FL'
where id in (
  '33333333-3333-4333-8333-333333333333',
  '44444444-4444-4444-8444-444444444444'
);

do $$
begin
  begin
    insert into public.step_completions (merchant_id, step_key)
    values ('33333333-3333-4333-8333-333333333333', 'disclosures');
    raise exception 'needs_review state advanced past the cost sheet';
  exception
    when others then
      if sqlerrm = 'needs_review state advanced past the cost sheet' then
        raise;
      end if;
  end;
end
$$;

do $$
begin
  begin
    update public.state_program_rules set status = 'approved' where state_code = 'WA';
    raise exception 'WA override was allowed';
  exception
    when others then
      if sqlerrm = 'WA override was allowed' then
        raise;
      end if;
  end;
end
$$;

do $$
begin
  begin
    update public.state_program_rules
    set fee_collection_enabled = true, status = 'approved'
    where state_code = 'FL';
    raise exception 'fee gate opened without attorney approval';
  exception
    when others then
      if sqlerrm = 'fee gate opened without attorney approval' then
        raise;
      end if;
  end;
end
$$;

update public.state_program_rules
set status = 'approved', effective_date = current_date
where state_code = 'FL';

-- Staff at aal1 cannot read merchant files.
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', false);
select set_config('request.jwt.claim.aal', 'aal1', false);
set role authenticated;
select pg_temp.assert_true(
  (select count(*) from public.merchants) = 0,
  'staff without MFA cannot read merchant files'
);
reset role;
select set_config('request.jwt.claim.sub', '', false);
select set_config('request.jwt.claim.aal', 'aal2', false);

-- Non-admin cannot change a state gate.
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', false);
set role authenticated;
do $$
begin
  begin
    update public.state_program_rules set status = 'approved' where state_code = 'GA';
    if found then
      raise exception 'staff changed a state gate';
    end if;
  exception
    when others then
      if sqlerrm = 'staff changed a state gate' then
        raise;
      end if;
  end;
end
$$;
reset role;
select pg_temp.assert_true(
  (select status from public.state_program_rules where state_code = 'GA') = 'needs_review',
  'staff cannot approve a state'
);

-- ISO sees own badge awards and the public leaderboard, not another ISO's awards.
reset role;
update public.isos
set display_name = coalesce(display_name, legal_name),
    leaderboard_opt_in = true
where id = '11111111-1111-4111-8111-111111111111';
insert into public.isos (id, legal_name, display_name, email, referral_code, tier_code, commission_rate, status)
values (
  '22222222-2222-4222-8222-222222222222',
  'Other ISO',
  'Other ISO',
  'other-iso@example.com',
  'OTHERISO',
  'starting_offer',
  0.2000,
  'active'
)
on conflict (id) do nothing;

insert into public.iso_badge_awards (iso_id, badge_code, reason, source)
values
  ('11111111-1111-4111-8111-111111111111', 'first_referral', 'RLS own award', 'manual'),
  ('22222222-2222-4222-8222-222222222222', 'first_referral', 'RLS other award', 'manual')
on conflict (iso_id, badge_code) do nothing;

select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', false);
set role authenticated;
select pg_temp.assert_true(
  (select count(*) from public.iso_badge_awards) = 1,
  'ISO sees only its own badge awards'
);
select pg_temp.assert_true(
  (select count(*) from public.iso_public_leaderboard('all_time')) >= 1,
  'ISO can read the public leaderboard'
);
select pg_temp.assert_true(
  not exists (
    select 1
    from public.iso_public_leaderboard('all_time')
    where display_name ilike '%Harbor%' or display_name ilike '%merchant%'
  ),
  'leaderboard shows ISO display names only'
);
select pg_temp.assert_true(
  not exists (
    select 1
    from public.iso_public_leaderboard('all_time')
    where display_name = 'Other ISO'
  ),
  'leaderboard hides ISOs that have not opted in'
);

-- Negotiator can read assigned enrollment steps and write a legal-event alert.
reset role;
insert into public.step_completions (merchant_id, step_key)
values ('33333333-3333-4333-8333-333333333333', 'sales_close')
on conflict (merchant_id, step_key) do nothing;
select set_config('request.jwt.claim.sub', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', false);
set role authenticated;
select pg_temp.assert_true(
  (select count(*) from public.step_completions where merchant_id = '33333333-3333-4333-8333-333333333333') >= 1,
  'negotiator can read enrollment steps for an assigned file'
);
insert into public.merchant_alerts (merchant_id, alert_type, message, status)
values (
  '33333333-3333-4333-8333-333333333333',
  'legal_event',
  'RLS negotiator alert',
  'open'
);
select pg_temp.assert_true(
  (select count(*) from public.merchant_alerts where message = 'RLS negotiator alert') = 1,
  'negotiator legal-event alert is stored'
);

-- Attorney and team lead matrix.
reset role;
select set_config('request.jwt.claim.sub', '', false);
insert into auth.users (id, email, raw_app_meta_data)
values
  ('12121212-1212-4121-8121-121212121212', 'attorney@example.com', '{"role":"attorney"}'::jsonb),
  ('13131313-1313-4131-8131-131313131313', 'lead@example.com', '{"role":"team_lead"}'::jsonb)
on conflict (id) do nothing;
update public.profiles set role = 'attorney' where id = '12121212-1212-4121-8121-121212121212';
update public.profiles set role = 'team_lead' where id = '13131313-1313-4131-8131-131313131313';
update public.merchants
set assigned_attorney_id = '12121212-1212-4121-8121-121212121212'
where id = '33333333-3333-4333-8333-333333333333';
update public.isos
set team_lead_profile_id = '13131313-1313-4131-8131-131313131313'
where id = '11111111-1111-4111-8111-111111111111';
insert into public.legal_events (merchant_id, event_type, status, notes)
values ('33333333-3333-4333-8333-333333333333', 'lawsuit', 'open', 'Assigned legal file');

select set_config('request.jwt.claim.sub', '12121212-1212-4121-8121-121212121212', false);
select set_config('request.jwt.claim.aal', 'aal2', false);
set role authenticated;
select pg_temp.assert_true(
  (select count(*) from public.merchants) = 1,
  'attorney sees only the assigned legal file'
);
select pg_temp.assert_true(
  (select count(*) from public.legal_events) = 1,
  'attorney sees legal events on the assigned file'
);
select pg_temp.assert_true(
  (select count(*) from public.program_settings) = 0,
  'attorney cannot read program settings'
);
select pg_temp.assert_true(
  (select count(*) from public.merchant_bank_statement_addresses) = 0,
  'attorney cannot read bank details'
);

reset role;
select set_config('request.jwt.claim.sub', '13131313-1313-4131-8131-131313131313', false);
set role authenticated;
select pg_temp.assert_true(
  (select count(*) from public.merchants) >= 1,
  'team lead can read merchant files'
);
select pg_temp.assert_true(
  (select count(*) from public.merchant_bank_statement_addresses) = 0,
  'team lead cannot read bank details'
);
select pg_temp.assert_true(
  (select count(*) from public.program_settings) = 0,
  'team lead cannot read settings'
);

reset role;

-- Advisor hardening: helpers are not executable anonymously, trigger functions
-- are not callable by signed-in users, and every foreign key has an index.
select pg_temp.assert_true(
  not has_function_privilege('anon', 'public.state_status(text)', 'execute')
  and not has_function_privilege('anon', 'public.is_team_lead()', 'execute')
  and not has_function_privilege('anon', 'public.contact_is_blocked(text, text)', 'execute'),
  'anon cannot execute role helpers'
);
select pg_temp.assert_true(
  has_function_privilege('authenticated', 'public.is_team_lead()', 'execute')
  and has_function_privilege('service_role', 'public.contact_is_blocked(text, text)', 'execute'),
  'authenticated and service_role keep helper access'
);
select pg_temp.assert_true(
  not has_function_privilege('authenticated', 'public.stamp_iso_first_deal()', 'execute')
  and not has_function_privilege('authenticated', 'public.touch_esign_envelope()', 'execute'),
  'trigger functions are not callable directly'
);
select pg_temp.assert_true(
  (
    select count(*) from pg_constraint c
    join pg_namespace n on n.oid = c.connamespace
    where c.contype = 'f' and n.nspname = 'public'
      and not exists (
        select 1 from pg_index i
        where i.indrelid = c.conrelid
          and (i.indkey::int2[])[0:array_length(c.conkey, 1) - 1] = c.conkey
      )
  ) = 0,
  'every foreign key has a covering index'
);

-- Lead desk: staff, team leads and admins work leads; partners and merchants
-- never see them; nobody deletes a lead through the API roles.
reset role;
insert into public.leads (id, source, legal_name, state, phones, status)
values ('77777777-7777-4777-8777-777777777777', 'manual', 'RLS Lead LLC', 'TX', '[]'::jsonb, 'new')
on conflict (id) do nothing;

select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', false);
set role authenticated;
select pg_temp.assert_true(
  (select count(*) from public.leads where id = '77777777-7777-4777-8777-777777777777') = 1,
  'staff can read leads'
);
update public.leads set status = 'working', attempts = 1 where id = '77777777-7777-4777-8777-777777777777';
select pg_temp.assert_true(
  (select status from public.leads where id = '77777777-7777-4777-8777-777777777777') = 'working',
  'staff can update a lead'
);
insert into public.lead_events (lead_id, actor_profile_id, kind, outcome, note)
values ('77777777-7777-4777-8777-777777777777', auth.uid(), 'call', 'no_answer', 'RLS staff call');
select pg_temp.assert_true(
  (select count(*) from public.lead_events where note = 'RLS staff call') = 1,
  'staff can log a lead event'
);
delete from public.leads where id = '77777777-7777-4777-8777-777777777777';
select pg_temp.assert_true(
  (select count(*) from public.leads where id = '77777777-7777-4777-8777-777777777777') = 1,
  'staff cannot delete a lead'
);

reset role;
select set_config('request.jwt.claim.sub', '13131313-1313-4131-8131-131313131313', false);
set role authenticated;
select pg_temp.assert_true(
  (select count(*) from public.leads where id = '77777777-7777-4777-8777-777777777777') = 1,
  'team lead can read leads'
);

reset role;
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', false);
set role authenticated;
select pg_temp.assert_true(
  (select count(*) from public.leads) = 0 and (select count(*) from public.lead_events) = 0,
  'partner cannot read leads or lead events'
);

reset role;
select set_config('request.jwt.claim.sub', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', false);
set role authenticated;
select pg_temp.assert_true(
  (select count(*) from public.leads) = 0,
  'merchant cannot read leads'
);
reset role;

select 'phase3 rls checks passed' as result;
