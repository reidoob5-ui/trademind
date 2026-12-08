-- Plano, check-ins e diário de cada conta. Igual ao aplicado no projeto TradeMind. Seguro para repetir.
create table if not exists public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) < 1000000),
  plan text check (plan is null or plan in ('basic','professional','premium')),
  updated_at timestamptz not null default now()
);

alter table public.user_state enable row level security;

drop policy if exists user_state_select_own on public.user_state;
create policy user_state_select_own on public.user_state for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists user_state_insert_own on public.user_state;
create policy user_state_insert_own on public.user_state for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists user_state_update_own on public.user_state;
create policy user_state_update_own on public.user_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists user_state_delete_own on public.user_state;
create policy user_state_delete_own on public.user_state for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.user_state from anon, authenticated;
grant select, delete on public.user_state to authenticated;
-- A coluna plan fica fora: só o servidor a poderá escrever quando houver pagamentos.
grant insert (user_id, data), update (user_id, data) on public.user_state to authenticated;

create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists user_state_set_updated_at on public.user_state;
create trigger user_state_set_updated_at before update on public.user_state
  for each row execute function public.set_updated_at();
