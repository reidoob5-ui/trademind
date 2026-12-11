# Dados, segurança e operações

## Persistência

### Estado do utilizador
A versão atual usa a tabela `public.user_state` para sincronizar o estado serializado do plano e do diário. O cliente local continua a ser usado como armazenamento local e experiência offline.

### Autenticação
A autenticação é fornecida pelo Supabase Auth. O frontend usa a chave pública/publishable apropriada; nunca colocar `service_role` no frontend.

### Row Level Security
As políticas devem garantir que cada utilizador apenas lê e altera o seu próprio estado. Qualquer nova tabela com dados pessoais precisa de RLS e políticas explícitas.

## Retenção
O padrão de retenção é 90 dias. Com conta e escolha explícita, `historyDays: 365` estende a retenção de sessões, check-ins e banca para até um ano; `src/storage.ts` aplica a política no cliente e `supabase/retention.sql` mantém a cópia da conta até ao mesmo prazo de inatividade. Ao atualizar o produto, executar o script de retenção atualizado no SQL Editor para substituir o agendamento existente. Dados sem atividade são apagados pelo cron após o prazo aplicável.

## IA e quota
- Endpoint: `api/coach.ts`.
- Quota: `supabase/migrations/20261208030000_ai_quota.sql`.
- Limites definidos na migration: 80 mensagens por utilizador/dia e 1.500 mensagens totais/dia.
- A IA deve exigir autenticação e consentimento.
- Não registar tokens, segredos ou conteúdo pessoal desnecessário nos logs.

## Prints do histórico (0.4.0)
- Endpoint: `api/history.ts`. Exige sessão Supabase e consome a quota própria de prints (`consume_history_quota`: 10 por conta e 300 no total, por dia). Valida pelos primeiros bytes que a imagem é mesmo JPEG, PNG ou WebP.
- A imagem é reduzida no navegador (máx. 1600 px, JPEG) e enviada ao AI Gateway. Não é guardada no servidor nem em `user_state`; só ficam as operações que o trader confirmou.
- O ecrã avisa para cortar nome, e-mail e números de conta antes de enviar.
- O texto de consentimento do plano já menciona que os prints passam pela IA.
- O produto não pede nem guarda credenciais de corretoras.
- A importação CSV é local: cabeçalhos aceites são Data e Resultado/PnL, com Hora e Entrada opcionais. Não chama IA nem serviços externos; as linhas são apresentadas para revisão antes de gravar.
- O pedido de apoio guarda apenas o nome escolhido pelo utilizador e a confirmação de consentimento da pessoa. A mensagem só abre quando o utilizador toca no botão; o destinatário e o envio são confirmados fora do TradeMind. Não se recolhem telefone nem e-mail.

## Cabeçalhos e navegador
`vercel.json` define `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` e HSTS. Falta uma Content-Security-Policy. O service worker (`public/sw.js`) nunca guarda em cache `/api` nem pedidos a outros domínios.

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
