-- O servidor (service_role) precisa de ler/escrever nas tabelas de pagamentos; os utilizadores continuam sem escrita.
grant select, insert, update, delete on public.subscriptions to service_role;
grant select, insert, update, delete on public.payments to service_role;
grant select, insert, update, delete on public.webhook_events to service_role;
grant select, insert, update, delete on public.admin_log to service_role;
grant select, insert, update, delete on public.user_state to service_role;
