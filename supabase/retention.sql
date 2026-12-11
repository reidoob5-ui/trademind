-- Apaga cópias sem atividade após o período de retenção escolhido (90 dias ou 1 ano).
-- Correr no SQL Editor do Supabase depois da migração.
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'trademind-retention';
select cron.schedule(
  'trademind-retention', '0 3 * * *',
  $$delete from public.user_state
    where updated_at < now() - case
      when data ->> 'historyDays' = '365' then interval '365 days'
      else interval '90 days'
    end$$
);
