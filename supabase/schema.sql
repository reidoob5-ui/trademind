-- TradeMind: authenticated, user-scoped data foundation.
-- Apply in the Supabase SQL Editor. Safe to re-run on an existing starter project.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.methodology_versions (
  id uuid primary key default gen_random_uuid(),
  version text not null unique,
  weights jsonb not null,
  thresholds jsonb not null,
  notes text,
  created_at timestamptz not null default now()
);

insert into public.methodology_versions(version, weights, thresholds, notes)
values (
  '0.1.0',
  '{"emotionalBalance":0.20,"physicalCondition":0.15,"sleepRecovery":0.10,"concentration":0.15,"discipline":0.15,"externalPressure":0.10,"strategicPreparation":0.15}'::jsonb,
  '{"favorable":85,"conditional":65}'::jsonb,
  'Hipóteses iniciais de produto; não constituem escala clínica validada.'
) on conflict (version) do nothing;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  experience_level text not null default 'beginner'
    check (experience_level in ('beginner','intermediate','advanced')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  score smallint not null check (score between 0 and 100),
  status text not null check (status in ('favorable','conditional','unfavorable','blocked')),
  methodology_version text not null references public.methodology_versions(version),
  answers jsonb not null,
  dimensions jsonb not null,
  explanation text not null,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table if not exists public.assessment_answers (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  foreign key (assessment_id, user_id) references public.assessments(id, user_id) on delete cascade,
  dimension_key text not null check (dimension_key in (
    'emotionalBalance','physicalCondition','sleepRecovery','concentration',
    'discipline','externalPressure','strategicPreparation'
  )),
  answer smallint not null check (answer between 0 and 4),
  created_at timestamptz not null default now(),
  unique (assessment_id, dimension_key)
);

create table if not exists public.assessment_results (
  assessment_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  foreign key (assessment_id, user_id) references public.assessments(id, user_id) on delete cascade,
  score smallint not null check (score between 0 and 100),
  status text not null check (status in ('favorable','conditional','unfavorable','blocked')),
  dimensions jsonb not null,
  blockers text[] not null default '{}',
  explanation text not null,
  methodology_version text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.risk_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  assessment_id uuid,
  blocker_key text not null check (blocker_key in (
    'impaired_by_substance','dangerous_sleepiness','revenge_trading','unable_to_focus'
  )),
  acknowledged_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (assessment_id, user_id) references public.assessments(id, user_id) on delete cascade
);

create table if not exists public.trading_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text,
  market text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  status text not null default 'planned' check (status in ('planned','active','completed','cancelled')),
  plan_followed boolean,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at)
);

create table if not exists public.trading_journal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.trading_sessions(id) on delete set null,
  entry_type text not null default 'reflection' check (entry_type in ('reflection','mistake','lesson','plan')),
  content text not null check (char_length(content) between 1 and 10000),
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.emotional_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid references public.trading_sessions(id) on delete set null,
  phase text not null check (phase in ('before','during','after')),
  emotion text not null check (char_length(emotion) between 1 and 80),
  intensity smallint not null check (intensity between 1 and 5),
  note text check (note is null or char_length(note) <= 2000),
  recorded_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  language text not null default 'pt' check (language in ('pt','en','es')),
  timezone text not null default 'UTC',
  market text,
  reminders_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','pro','premium')),
  status text not null default 'inactive' check (status in ('inactive','trialing','active','past_due','cancelled','expired')),
  provider text check (provider is null or provider in ('paddle','stripe','manual')),
  provider_customer_id text,
  provider_subscription_id text unique,
  current_period_start timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists assessments_user_created_idx on public.assessments(user_id, created_at desc);
create index if not exists assessment_answers_user_idx on public.assessment_answers(user_id, assessment_id);
create index if not exists risk_events_user_created_idx on public.risk_events(user_id, created_at desc);
create index if not exists trading_sessions_user_started_idx on public.trading_sessions(user_id, started_at desc);
create index if not exists trading_journal_user_created_idx on public.trading_journal(user_id, created_at desc);
create index if not exists emotional_records_user_recorded_idx on public.emotional_records(user_id, recorded_at desc);
create index if not exists subscriptions_user_status_idx on public.subscriptions(user_id, status);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
drop trigger if exists trading_sessions_set_updated_at on public.trading_sessions;
create trigger trading_sessions_set_updated_at before update on public.trading_sessions
for each row execute function public.set_updated_at();
drop trigger if exists user_preferences_set_updated_at on public.user_preferences;
create trigger user_preferences_set_updated_at before update on public.user_preferences
for each row execute function public.set_updated_at();
drop trigger if exists subscriptions_set_updated_at on public.subscriptions;
create trigger subscriptions_set_updated_at before update on public.subscriptions
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name'));
  insert into public.user_preferences(user_id) values (new.id);
  insert into public.subscriptions(user_id, plan, status) values (new.id, 'free', 'active');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.assessments enable row level security;
alter table public.assessment_answers enable row level security;
alter table public.assessment_results enable row level security;
alter table public.risk_events enable row level security;
alter table public.trading_sessions enable row level security;
alter table public.trading_journal enable row level security;
alter table public.emotional_records enable row level security;
alter table public.user_preferences enable row level security;
alter table public.subscriptions enable row level security;
alter table public.methodology_versions enable row level security;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles for select to authenticated using (auth.uid() = id);
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users manage own assessments" on public.assessments;
create policy "Users manage own assessments" on public.assessments for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own assessment answers" on public.assessment_answers;
create policy "Users manage own assessment answers" on public.assessment_answers for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own assessment results" on public.assessment_results;
create policy "Users manage own assessment results" on public.assessment_results for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own risk events" on public.risk_events;
create policy "Users manage own risk events" on public.risk_events for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own trading sessions" on public.trading_sessions;
create policy "Users manage own trading sessions" on public.trading_sessions for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own journal" on public.trading_journal;
create policy "Users manage own journal" on public.trading_journal for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own emotional records" on public.emotional_records;
create policy "Users manage own emotional records" on public.emotional_records for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage own preferences" on public.user_preferences;
create policy "Users manage own preferences" on public.user_preferences for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users read own subscription" on public.subscriptions;
create policy "Users read own subscription" on public.subscriptions for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Authenticated users read methodology" on public.methodology_versions;
create policy "Authenticated users read methodology" on public.methodology_versions for select to authenticated using (true);

-- No anonymous policies are created. Subscription writes remain server-controlled.


-- Readiness tests and management gate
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


-- Hardened payload validation for readiness submissions
-- Reject missing, non-array and incomplete payloads before calculating readiness scores.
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
  if p_concentration_answers is null or jsonb_typeof(p_concentration_answers) is distinct from 'array' then raise exception 'O teste de concentração está incompleto.'; end if;
  if jsonb_array_length(p_concentration_answers) <> 8 then raise exception 'O teste de concentração está incompleto.'; end if;
  if p_anxiety_answers is null or jsonb_typeof(p_anxiety_answers) is distinct from 'array' then raise exception 'O teste de estado emocional está incompleto.'; end if;
  if jsonb_array_length(p_anxiety_answers) <> 8 then raise exception 'O teste de estado emocional está incompleto.'; end if;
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
  insert into public.readiness_checks (user_id, concentration_score, anxiety_score, concentration_passed, anxiety_passed, concentration_answers, anxiety_answers, valid_until)
  values (v_user_id, v_concentration_score, v_anxiety_score, v_concentration_passed, v_anxiety_passed, p_concentration_answers, p_anxiety_answers, now() + interval '12 hours')
  returning * into v_check;
  return jsonb_build_object('id', v_check.id, 'concentration_score', v_concentration_score, 'anxiety_score', v_anxiety_score,
    'concentration_passed', v_concentration_passed, 'anxiety_passed', v_anxiety_passed,
    'both_passed', (v_concentration_passed and v_anxiety_passed), 'valid_until', v_check.valid_until);
end;
$$;
revoke all on function public.submit_readiness_check(jsonb,jsonb) from public, anon;
grant execute on function public.submit_readiness_check(jsonb,jsonb) to authenticated;


-- Final invoker-based readiness validation
-- Use a validating trigger and SECURITY INVOKER RPC; no authenticated SECURITY DEFINER endpoint.
create or replace function public.validate_readiness_check()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_expected integer[] := array[2,3,1,4,2,3,2,2];
  v_correct integer := 0;
  v_anxiety_total integer := 0;
  v_i integer;
  v_value integer;
begin
  if auth.uid() is null then raise exception 'É necessário iniciar sessão.'; end if;
  new.user_id := auth.uid();
  if new.concentration_answers is null or jsonb_typeof(new.concentration_answers) is distinct from 'array'
     or jsonb_array_length(new.concentration_answers) <> 8 then raise exception 'O teste de concentração está incompleto.'; end if;
  if new.anxiety_answers is null or jsonb_typeof(new.anxiety_answers) is distinct from 'array'
     or jsonb_array_length(new.anxiety_answers) <> 8 then raise exception 'O teste de estado emocional está incompleto.'; end if;
  for v_i in 0..7 loop
    if (new.concentration_answers ->> v_i) !~ '^[0-6]$' then raise exception 'Resposta inválida no teste de concentração.'; end if;
    v_value := (new.concentration_answers ->> v_i)::integer;
    if v_value = v_expected[v_i + 1] then v_correct := v_correct + 1; end if;
    if (new.anxiety_answers ->> v_i) !~ '^[0-4]$' then raise exception 'Resposta inválida no teste emocional.'; end if;
    v_anxiety_total := v_anxiety_total + (new.anxiety_answers ->> v_i)::integer;
  end loop;
  new.concentration_score := round(v_correct * 100.0 / 8);
  new.anxiety_score := round(v_anxiety_total * 100.0 / 32);
  new.concentration_passed := new.concentration_score >= 75;
  new.anxiety_passed := new.anxiety_score <= 35;
  new.valid_until := now() + interval '12 hours';
  return new;
end;
$$;
drop trigger if exists readiness_check_validate on public.readiness_checks;
create trigger readiness_check_validate before insert on public.readiness_checks for each row execute function public.validate_readiness_check();
drop policy if exists "Users submit own readiness checks" on public.readiness_checks;
create policy "Users submit own readiness checks" on public.readiness_checks for insert to authenticated with check ((select auth.uid()) = user_id);
grant insert on public.readiness_checks to authenticated;

create or replace function public.submit_readiness_check(p_concentration_answers jsonb, p_anxiety_answers jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare v_check public.readiness_checks%rowtype;
begin
  if auth.uid() is null then raise exception 'É necessário iniciar sessão.'; end if;
  insert into public.readiness_checks (user_id, concentration_answers, anxiety_answers, concentration_score, anxiety_score, concentration_passed, anxiety_passed, valid_until)
  values (auth.uid(), p_concentration_answers, p_anxiety_answers, 0, 0, false, false, now())
  returning * into v_check;
  return jsonb_build_object('id', v_check.id, 'concentration_score', v_check.concentration_score, 'anxiety_score', v_check.anxiety_score,
    'concentration_passed', v_check.concentration_passed, 'anxiety_passed', v_check.anxiety_passed,
    'both_passed', (v_check.concentration_passed and v_check.anxiety_passed), 'valid_until', v_check.valid_until);
end;
$$;
revoke all on function public.submit_readiness_check(jsonb,jsonb) from public, anon;
grant execute on function public.submit_readiness_check(jsonb,jsonb) to authenticated;
revoke all on function public.validate_readiness_check() from public, anon, authenticated;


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