-- Independent concentration and emotional-state tests, plus a server-validated gate for management plans.
create table if not exists public.readiness_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  concentration_score smallint not null check (concentration_score between 0 and 100),
  anxiety_score smallint not null check (anxiety_score between 0 and 100),
  concentration_passed boolean not null,
  anxiety_passed boolean not null,
  concentration_answers jsonb not null,
  anxiety_answers jsonb not null,
  valid_until timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists readiness_checks_user_created_idx on public.readiness_checks(user_id, created_at desc);

create table if not exists public.management_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  readiness_check_id uuid not null references public.readiness_checks(id),
  starting_balance numeric(14,2) not null check (starting_balance > 0),
  currency text not null check (currency in ('AOA','USD','EUR')),
  risk_per_trade_percent numeric(5,2) not null check (risk_per_trade_percent > 0 and risk_per_trade_percent <= 5),
  max_daily_loss_percent numeric(5,2) not null check (max_daily_loss_percent > 0 and max_daily_loss_percent <= 10),
  max_trades_per_day smallint not null check (max_trades_per_day between 1 and 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists management_plans_user_created_idx on public.management_plans(user_id, created_at desc);

alter table public.readiness_checks enable row level security;
alter table public.management_plans enable row level security;

drop policy if exists "Users read own readiness checks" on public.readiness_checks;
create policy "Users read own readiness checks" on public.readiness_checks for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users read own management plans" on public.management_plans;
create policy "Users read own management plans" on public.management_plans for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users create plans only after passing both tests" on public.management_plans;
create policy "Users create plans only after passing both tests" on public.management_plans
for insert to authenticated with check (
  (select auth.uid()) = user_id and exists (
    select 1 from public.readiness_checks rc
    where rc.id = readiness_check_id and rc.user_id = (select auth.uid())
      and rc.concentration_passed = true and rc.anxiety_passed = true and rc.valid_until > now()
  )
);
grant select on public.readiness_checks to authenticated;
grant select, insert on public.management_plans to authenticated;

create or replace function public.submit_readiness_check(p_concentration_answers jsonb, p_anxiety_answers jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid := auth.uid();
  v_expected integer[] := array[2,3,1,4,2,3,2,2];
  v_correct integer := 0;
  v_i integer;
  v_value integer;
  v_concentration_score integer;
  v_anxiety_total integer := 0;
  v_anxiety_score integer;
  v_concentration_passed boolean;
  v_anxiety_passed boolean;
  v_check public.readiness_checks%rowtype;
begin
  if v_user_id is null then raise exception 'É necessário iniciar sessão.'; end if;
  if jsonb_typeof(p_concentration_answers) <> 'array' or jsonb_array_length(p_concentration_answers) <> 8 then
    raise exception 'O teste de concentração está incompleto.';
  end if;
  if jsonb_typeof(p_anxiety_answers) <> 'array' or jsonb_array_length(p_anxiety_answers) <> 8 then
    raise exception 'O teste de estado emocional está incompleto.';
  end if;
  for v_i in 0..7 loop
    if (p_concentration_answers ->> v_i) !~ '^[0-6]$' then raise exception 'Resposta inválida no teste de concentração.'; end if;
    v_value := (p_concentration_answers ->> v_i)::integer;
    if v_value = v_expected[v_i + 1] then v_correct := v_correct + 1; end if;
    if (p_anxiety_answers ->> v_i) !~ '^[0-4]$' then raise exception 'Resposta inválida no teste emocional.'; end if;
    v_anxiety_total := v_anxiety_total + (p_anxiety_answers ->> v_i)::integer;
  end loop;
  v_concentration_score := round(v_correct * 100.0 / 8);
  v_anxiety_score := round(v_anxiety_total * 100.0 / 32);
  v_concentration_passed := v_concentration_score >= 75;
  v_anxiety_passed := v_anxiety_score <= 35;
  insert into public.readiness_checks (
    user_id, concentration_score, anxiety_score, concentration_passed, anxiety_passed,
    concentration_answers, anxiety_answers, valid_until
  ) values (
    v_user_id, v_concentration_score, v_anxiety_score, v_concentration_passed, v_anxiety_passed,
    p_concentration_answers, p_anxiety_answers, now() + interval '12 hours'
  ) returning * into v_check;
  return jsonb_build_object(
    'id', v_check.id, 'concentration_score', v_concentration_score, 'anxiety_score', v_anxiety_score,
    'concentration_passed', v_concentration_passed, 'anxiety_passed', v_anxiety_passed,
    'both_passed', (v_concentration_passed and v_anxiety_passed), 'valid_until', v_check.valid_until
  );
end;
$$;
revoke all on function public.submit_readiness_check(jsonb,jsonb) from public, anon;
grant execute on function public.submit_readiness_check(jsonb,jsonb) to authenticated;
