-- ISO commission cannot exceed the owner-approved 30% cap.

alter table public.isos
  drop constraint if exists isos_commission_rate_cap;
alter table public.isos
  add constraint isos_commission_rate_cap
  check (commission_rate <= 0.3000);

alter table public.isos
  drop constraint if exists isos_negotiated_starting_rate_cap;
alter table public.isos
  add constraint isos_negotiated_starting_rate_cap
  check (negotiated_starting_rate is null or negotiated_starting_rate <= 0.3000);
