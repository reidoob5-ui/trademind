-- Prevent the configured worst-case risk across the day's planned operations from exceeding the daily loss cap.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'management_plans_aggregate_daily_risk_check'
      and conrelid = 'public.management_plans'::regclass
  ) then
    alter table public.management_plans
      add constraint management_plans_aggregate_daily_risk_check
      check (risk_per_trade_percent * max_trades_per_day <= max_daily_loss_percent);
  end if;
end;
$$;