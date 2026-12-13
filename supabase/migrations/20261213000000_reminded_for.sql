-- Guarda para que fim de plano já foi enviado o aviso por email (um aviso por período).
alter table public.subscriptions add column if not exists reminded_for timestamptz;
