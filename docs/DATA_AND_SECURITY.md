# Dados, segurança e operações

## Persistência

### Estado do utilizador
A versão 0.3.0 usa a tabela `public.user_state` para sincronizar o estado serializado do plano e do diário. O cliente local continua a ser usado como armazenamento local e experiência offline.

### Autenticação
A autenticação é fornecida pelo Supabase Auth. O frontend usa a chave pública/publishable apropriada; nunca colocar `service_role` no frontend.

### Row Level Security
As políticas devem garantir que cada utilizador apenas lê e altera o seu próprio estado. Qualquer nova tabela com dados pessoais precisa de RLS e políticas explícitas.

## Retenção
A migration `20261208020411_user_state_retention_90_days` e o agendamento `trademind-retention` removem registos de `user_state` cuja atualização seja anterior a 90 dias. Isto não significa que todos os dados locais ou todas as tabelas tenham a mesma política de retenção.

## IA e quota
- Endpoint: `api/coach.ts`.
- Quota: `supabase/migrations/20261208030000_ai_quota.sql`.
- Limites definidos na migration: 80 mensagens por utilizador/dia e 1.500 mensagens totais/dia.
- A IA deve exigir autenticação e consentimento.
- Não registar tokens, segredos ou conteúdo pessoal desnecessário nos logs.

## Lista de verificação para cada alteração de dados
- [ ] Migration SQL criada em `supabase/migrations/`.
- [ ] Migration aplicada no projeto correto.
- [ ] RLS ativado.
- [ ] Policies testadas com utilizador autenticado e sem autenticação.
- [ ] Índices adicionados para chaves estrangeiras/consultas relevantes.
- [ ] Retenção e eliminação documentadas.
- [ ] Dados existentes preservados/migrados de forma segura.
- [ ] `supabase/schema.sql` atualizado para refletir o estado desejado.

## Verificações operacionais
Antes de declarar uma versão pronta, registar:
- Build e TypeScript.
- Testes automatizados.
- Resultado de deployment Preview.
- Health check.
- Testes autenticados das APIs.
- Estado dos avisos de segurança Supabase.
- Verificação das variáveis de ambiente Vercel sem revelar valores.
- Teste de sincronização entre dois dispositivos/sessões quando aplicável.

Nunca declarar uma integração funcional apenas porque o endpoint existe ou responde HTTP 200/405.

## Eventos de banca
Os acertos manuais da banca (`bank`: valor anterior, valor novo e motivo) ficam no mesmo documento `user_state.data`, sujeitos à mesma RLS, ao consentimento e à retenção de 90 dias. Não há tabela nova.
