-- Pagamentos em cripto (NOWPayments): novo fornecedor e o endereço da fatura.
alter table public.payments drop constraint if exists payments_provider_check;
alter table public.payments add constraint payments_provider_check check (provider in ('appypay','nowpayments'));
alter table public.payments add column if not exists checkout_url text;
alter table public.subscriptions drop constraint if exists subscriptions_provider_check;
alter table public.subscriptions add constraint subscriptions_provider_check check (provider is null or provider = any (array['paddle','stripe','manual','appypay','nowpayments']));
