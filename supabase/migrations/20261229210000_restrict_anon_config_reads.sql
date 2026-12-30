-- Config, disclosure, and ISO catalog rows were readable by the anonymous
-- publishable key because the SELECT policies used `using (true)`.
-- The app loads these tables with the service role. Browser clients must be signed in.

drop policy if exists restricted_states_read on public.restricted_states;
create policy restricted_states_read
  on public.restricted_states for select
  to authenticated
  using (true);

drop policy if exists program_settings_read on public.program_settings;
create policy program_settings_read
  on public.program_settings for select
  to authenticated
  using (true);

drop policy if exists iso_tier_definitions_read on public.iso_tier_definitions;
create policy iso_tier_definitions_read
  on public.iso_tier_definitions for select
  to authenticated
  using (true);

drop policy if exists citadel_plan_tiers_read on public.citadel_plan_tiers;
create policy citadel_plan_tiers_read
  on public.citadel_plan_tiers for select
  to authenticated
  using (true);

drop policy if exists disclosure_versions_read on public.disclosure_versions;
create policy disclosure_versions_read
  on public.disclosure_versions for select
  to authenticated
  using (true);

drop policy if exists verbal_script_versions_read on public.verbal_script_versions;
create policy verbal_script_versions_read
  on public.verbal_script_versions for select
  to authenticated
  using (true);

drop policy if exists state_program_rules_read on public.state_program_rules;
create policy state_program_rules_read
  on public.state_program_rules for select
  to authenticated
  using (true);

drop policy if exists iso_badge_definitions_read on public.iso_badge_definitions;
create policy iso_badge_definitions_read
  on public.iso_badge_definitions for select
  to authenticated
  using (true);

drop policy if exists iso_perks_read on public.iso_perks;
create policy iso_perks_read
  on public.iso_perks for select
  to authenticated
  using (true);

drop policy if exists iso_wheel_milestones_read on public.iso_wheel_milestones;
create policy iso_wheel_milestones_read
  on public.iso_wheel_milestones for select
  to authenticated
  using (true);
