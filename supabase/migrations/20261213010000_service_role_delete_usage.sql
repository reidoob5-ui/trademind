-- Eliminar conta (api/account.ts) apaga também os contadores de uso.
grant select, delete on public.ai_usage to service_role;
grant select, delete on public.history_usage to service_role;
