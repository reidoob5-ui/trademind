-- Pagamentos: Paddle (cartão, estrangeiros) e Multicaixa Express via AppyPay (Angola, 30 dias de cada vez).
-- O plano pago só é escrito pelo servidor (service role). O cliente só lê o que é seu.

alter table public.subscriptions drop constraint if exists subscriptions_plan_check;
alter table public.subscriptions add constraint subscriptions_plan_check
  check (plan = any (array['free','basic','professional','premium','pro']));
alter table public.subscriptions drop constraint if exists subscriptions_provider_check;
alter table public.subscriptions add constraint subscriptions_provider_check
  check (provider is null or provider = any (array['paddle','stripe','manual','appypay']));

-- Uma subscrição por utilizador.
create unique index if not exists subscriptions_user_unique on public.subscriptions (user_id);

revoke all on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;
drop policy if exists subscriptions_select_own on public.subscriptions;
create policy subscriptions_select_own on public.subscriptions for select to authenticated using (user_id = (select auth.uid()));

-- Uma linha por cobrança Multicaixa Express. O id é o merchantTransactionId enviado ao AppyPay.
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null check (plan in ('basic','professional','premium')),
  provider text not null default 'appypay' check (provider in ('appypay')),
  amount numeric not null check (amount > 0),
  currency text not null default 'AOA',
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  provider_charge_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists payments_user_idx on public.payments (user_id, created_at desc);
alter table public.payments enable row level security;
revoke all on public.payments from anon, authenticated;
grant select on public.payments to authenticated;
drop policy if exists payments_select_own on public.payments;
create policy payments_select_own on public.payments for select to authenticated using (user_id = (select auth.uid()));

-- Idempotência dos webhooks do Paddle.
create table if not exists public.webhook_events (
  id text primary key,
  provider text not null,
  received_at timestamptz not null default now()
);
alter table public.webhook_events enable row level security;
revoke all on public.webhook_events from anon, authenticated;
