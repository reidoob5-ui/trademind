-- TradeMind database foundation. User data tables will be added with auth + RLS.
create extension if not exists pgcrypto;
create table if not exists public.methodology_versions (
 id uuid primary key default gen_random_uuid(), version text not null unique, weights jsonb not null, thresholds jsonb not null, notes text, created_at timestamptz not null default now()
);
insert into public.methodology_versions(version,weights,thresholds,notes) values (
 '0.1.0',
 '{"emotionalBalance":0.20,"physicalCondition":0.15,"sleepRecovery":0.10,"concentration":0.15,"discipline":0.15,"externalPressure":0.10,"strategicPreparation":0.15}'::jsonb,
 '{"favorable":85,"conditional":65}'::jsonb,
 'Valores iniciais de produto; necessitam de validação e calibração.'
) on conflict(version) do nothing;
-- Before storing assessments, add user_id FK, enable RLS and owner-only policies.

insert into public.methodology_versions(version,weights,thresholds,notes) values (
 '0.2.0',
 '{"sleep4to6":2,"feelingNotCalm":2,"problem":"presença+ligação","noSetupForce":3,"capitalNeeded":2,"targetMust":3}'::jsonb,
 '{"caution":3,"notToday":6}'::jsonb,
 'Check-in adaptativo. Hipóteses de produto, por validar. Detalhe em shared/checkin.ts.'
) on conflict(version) do nothing;

-- Estado desejado das quotas de IA (migrations 20261208030000_ai_quota e 20261209000000_history_quota).
-- ai_usage / consume_ai_quota(): 80 mensagens por conta e 1500 no total, por dia.
-- history_usage / consume_history_quota(): 10 prints por conta e 300 no total, por dia.
-- Ambas: RLS ativo, sem acesso direto de anon/authenticated à tabela; só a função (security definer) escreve.
