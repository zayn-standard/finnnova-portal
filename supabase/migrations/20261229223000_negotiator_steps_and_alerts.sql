-- Negotiators must read enrollment steps for assigned files so outreach can unlock.
-- Legal-event alerts were dropped because negotiators could not insert merchant_alerts.

drop policy if exists step_completions_negotiator_select on public.step_completions;
create policy step_completions_negotiator_select
  on public.step_completions for select
  using (public.negotiator_assigned_to(merchant_id));

drop policy if exists merchant_alerts_negotiator_select on public.merchant_alerts;
create policy merchant_alerts_negotiator_select
  on public.merchant_alerts for select
  using (public.negotiator_assigned_to(merchant_id));

drop policy if exists merchant_alerts_negotiator_insert on public.merchant_alerts;
create policy merchant_alerts_negotiator_insert
  on public.merchant_alerts for insert
  with check (public.negotiator_assigned_to(merchant_id));
