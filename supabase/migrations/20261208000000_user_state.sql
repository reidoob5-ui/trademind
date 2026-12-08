-- Plano, check-ins e diário de cada conta. Seguro para correr mais do que uma vez.
create table if not exists public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 1000000),
  updated_at timestamptz not null default now()
);

alter table public.user_state enable row level security;
revoke all on public.user_state from anon, authenticated;
grant select, insert, update, delete on public.user_state to authenticated;

drop policy if exists "user_state_owner" on public.user_state;
create policy "user_state_owner" on public.user_state
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- A data é sempre a do servidor.
create or replace function public.user_state_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists user_state_touch on public.user_state;
create trigger user_state_touch before insert or update on public.user_state
  for each row execute function public.user_state_touch();
