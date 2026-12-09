-- Limite diário de prints lidos por IA: cada print custa mais do que uma mensagem de texto.
-- 10 por conta e 300 no total, por dia. Mesmo padrão da quota de mensagens (ai_quota).
create table if not exists public.history_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  count int not null default 0,
  primary key (user_id, day)
);
alter table public.history_usage enable row level security;
revoke all on public.history_usage from anon, authenticated;

create or replace function public.consume_history_quota() returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); mine int; total int;
begin
  if me is null then return false; end if;
  select coalesce(sum(u.count), 0) into total from public.history_usage u where u.day = current_date;
  if total >= 300 then return false; end if;
  insert into public.history_usage as u (user_id, day, count) values (me, current_date, 1)
    on conflict (user_id, day) do update set count = u.count + 1 where u.count < 10
    returning u.count into mine;
  return mine is not null;
end $$;
revoke all on function public.consume_history_quota() from public, anon;
grant execute on function public.consume_history_quota() to authenticated;
