-- Limite diário de mensagens à IA: protege os créditos. 80 por conta, 1500 no total.
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  count int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

create or replace function public.consume_ai_quota() returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); mine int; total int;
begin
  if me is null then return false; end if;
  select coalesce(sum(u.count), 0) into total from public.ai_usage u where u.day = current_date;
  if total >= 1500 then return false; end if;
  insert into public.ai_usage as u (user_id, day, count) values (me, current_date, 1)
    on conflict (user_id, day) do update set count = u.count + 1 where u.count < 80
    returning u.count into mine;
  return mine is not null;
end $$;
revoke all on function public.consume_ai_quota() from public, anon;
grant execute on function public.consume_ai_quota() to authenticated;
