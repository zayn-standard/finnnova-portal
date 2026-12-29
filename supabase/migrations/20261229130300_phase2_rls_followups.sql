-- Follow-up RLS for Phase 2. New file only; do not edit earlier migrations.

-- Merchants may record their own disclosure acceptance.
create policy disclosure_acceptances_merchant_insert
  on public.disclosure_acceptances for insert
  with check (merchant_id = public.current_merchant_id());

-- ISO users see merchant status through the merchants table. Weekly payment
-- amounts are operational records for staff, admin, and the merchant.
drop policy if exists weekly_payments_iso_select on public.weekly_payments;

-- Commission ledger stays append-only. Paid status lives on payout batches.
comment on table public.commission_ledger is
  'Append-only ISO commission accruals and reversals. Payout status is stored on commission_payout_batches.';
