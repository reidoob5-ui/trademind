-- Opcional mas recomendado: apaga cópias sem atividade há mais de 90 dias.
-- Correr no SQL Editor do Supabase depois da migração.
create extension if not exists pg_cron;
select cron.schedule(
  'trademind-retention', '0 3 * * *',
  $$delete from public.user_state where updated_at < now() - interval '90 days'$$
);
