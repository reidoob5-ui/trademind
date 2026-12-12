-- Registo das ações do admin (quem fez o quê a quem). Só o servidor escreve; ninguém lê pelo cliente.
create table if not exists public.admin_log (
  id bigint generated always as identity primary key,
  admin_id uuid not null,
  action text not null,
  target uuid,
  details jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);
alter table public.admin_log enable row level security;
revoke all on public.admin_log from anon, authenticated;
