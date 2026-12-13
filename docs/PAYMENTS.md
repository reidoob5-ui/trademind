# Pagamentos

Três caminhos, todos com o plano ativado **só pelo servidor** (chave de serviço do Supabase, nunca no navegador):

| | Angola | Estrangeiros |
|---|---|---|
| Meio | Multicaixa Express via **AppyPay** | Cartão via **Paddle** (revendedor: trata dos impostos) |
| Modelo | 30 dias de cada vez; paga-se antes de expirar e os dias somam-se. Não renova sozinho (a renovação automática em Angola só existe por Débito Direto, com mandato assinado, e não está feita) | Subscrição mensal |
| Preço | Em kwanzas: preço em dólares × `AOA_PER_USD`, arredondado às 50 kz, calculado no servidor | Preço configurado no Paddle |
| Ativação | `api/pay.ts` pergunta ao AppyPay o estado da cobrança e só então ativa (`settle`); `api/appypay.ts` é só um aviso para «ir ver» | `api/paddle.ts`: webhook com assinatura HMAC verificada, evento processado uma só vez |

Código: `shared/billing.ts` (contas e verificação, testado), `api/_lib.ts`, `api/pay.ts`, `api/appypay.ts`, `api/paddle.ts`, `src/Checkout.tsx` (aba Planos). Tabelas: `subscriptions`, `payments`, `webhook_events` (migração `20261212000000_payments.sql`; o cliente só lê o que é seu).

## Variáveis de ambiente (Vercel → Settings → Environment Variables)

Nunca colar estes valores em conversas nem no GitHub.

Servidor (comuns): `SUPABASE_SERVICE_ROLE_KEY`.

AppyPay: `APPYPAY_API_URL` (base da API, sem barra final), `APPYPAY_CLIENT_ID`, `APPYPAY_CLIENT_SECRET`, `APPYPAY_PAYMENT_METHOD` (id do método Multicaixa Express/GPO que o AppyPay te dá), `AOA_PER_USD` (a taxa que decides, ex.: 900), opcionais `APPYPAY_TOKEN_URL`, `APPYPAY_SCOPE`. No painel do AppyPay, o aviso (callback) aponta para `https://<site>/api/appypay`.

Paddle: `PADDLE_WEBHOOK_SECRET`, `PADDLE_PRICE_BASIC`, `PADDLE_PRICE_PROFESSIONAL`, `PADDLE_PRICE_PREMIUM` (servidor); `VITE_PADDLE_CLIENT_TOKEN`, `VITE_PADDLE_ENV` (`sandbox` ou `production`), `VITE_PADDLE_PRICE_BASIC`, `VITE_PADDLE_PRICE_PROFESSIONAL`, `VITE_PADDLE_PRICE_PREMIUM` (navegador; o token de cliente é público por desenho). No Paddle, o webhook aponta para `https://<site>/api/paddle` com os eventos `subscription.*`.

## Por validar antes de abrir ao público

- AppyPay: os caminhos (`/charges`), os nomes dos campos e o `paymentMethod` seguem a documentação pública e o SDK da comunidade; confirmar no sandbox com as credenciais do contrato. O estado é lido de `responseStatus.status`.
- Paddle: a conta tem de ser aprovada (verificação do negócio). Testar primeiro em `sandbox`.
- Termos de uso, política de privacidade, reembolso e cancelamento (docs/PRICING.md) antes de cobrar a sério.
- As funcionalidades ainda não estão separadas por plano: o pagamento regista o plano, mas a app não bloqueia nada por plano.

## Planos e acesso (SaaS de subscrição)

Regras em `shared/access.ts` (testadas). Só se aplicam com `VITE_ENFORCE_PLANS=1` na Vercel; sem isso, tudo fica aberto como até agora.

| Plano | O que abre |
|---|---|
| Teste (conta nova, 7 dias) | Tudo do Básico |
| Básico | Check-in, veredicto, alertas, sessão, Meu plano, Diário dos últimos 7 dias |
| Profissional | + Diário completo, Evolução, Noite 1001, Importar prints |
| Premium | + Céu Duplo (selector, aviso ao vivo, fecho do dia) e Conversar com a IA |

Sem plano nem teste: só «Planos» e pagar (uma sessão já aberta pode ser terminada). Os alertas de segurança e o SOS nunca ficam atrás de plano. Os serviços de IA são barrados também no servidor (`allowed` em `api/coach.ts` e `api/history.ts`, resposta 402); o resto é interface, e os dados continuam no aparelho do utilizador.

## Painel de admin

Separador «Admin», visível só para os emails em `ADMIN_EMAILS` (servidor, separados por vírgulas, email confirmado). `api/admin.ts` mostra email, plano e validade, últimos pagamentos, uso da IA de hoje; permite dar dias de um plano, retirar o plano, bloquear e desbloquear. Nunca lê o diário, as emoções nem o plano de trading (guardrail 9). Cada ação grava em `admin_log` (migração `20261212010000_admin_log.sql`). Antes de ligar `VITE_ENFORCE_PLANS`, dá a ti e a quem já usa a app o plano que quiseres pelo painel, porque as contas antigas já passaram dos 7 dias de teste.

## Cripto (NOWPayments)

Terceiro caminho, para quem prefere cripto (USDT, USDC, Bitcoin e outras): `api/crypto.ts` cria a fatura no NOWPayments (preço do plano em dólares) e o cliente paga na página deles. `api/nowpayments.ts` recebe o aviso (IPN), só aceita com assinatura HMAC-SHA512 válida (`x-nowpayments-sig`), exige estado `finished` e a mesma cobrança e valor que criámos, e ativa 30 dias uma só vez. Pagar a menos (`partially_paid`) não ativa. Pagamento único, sem renovação automática (os dias somam-se).

Variáveis (Vercel): `NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET`, `SITE_URL` (ex.: `https://trademind-gold.vercel.app`, usado nos retornos), opcional `NOWPAYMENTS_API_URL` (`https://api-sandbox.nowpayments.io/v1` para testar). No painel do NOWPayments, o IPN aponta para `https://<site>/api/nowpayments`. Migração `20261212020000_crypto.sql`.

Por validar: os campos da API (`/invoice`, `x-api-key`, assinatura) vêm da documentação pública e de referências de terceiros; testar no sandbox. O NOWPayments cobra comissão (cerca de 0,3% a 1,5% por depósito, a confirmar) e pode manter os fundos em custódia até os levantares; a cripto não tem curso legal em Angola e as autoridades aconselham cautela, por isso convém confirmar com um jurista/contabilista como declarar este rendimento. Os mesmos termos, reembolsos e a privacidade têm de cobrir este meio.


## Regras de acesso (sem teste grátis)

- Só se usa a app com plano ativo (pago ou dado pelo admin). Conta sem plano: abre só **Planos** e **Conta & dados** (exportar/apagar dados). Os alertas de segurança e o SOS nunca ficam bloqueados.
- Aos 5 dias do fim aparece um aviso dentro da app com o botão «Renovar». (Aviso por email ainda não existe.)
- Ao expirar, os Planos abrem sozinhos e o resto fica bloqueado.
- Renovar antes de acabar soma: os dias que restam contam primeiro e depois entram os 30 novos (vale para pagamento e para «dar plano» no admin).
- O bloqueio só vale com `VITE_ENFORCE_PLANS=1` (navegador e servidor). O admin nunca é bloqueado.

## Aviso por email (5 dias antes)

`api/reminders.ts` corre todos os dias às 08:00 UTC (Vercel Cron em `vercel.json`) e envia um email a quem tem o plano a acabar em 5 dias ou menos, uma vez por período (`subscriptions.reminded_for`). Precisa na Vercel de:
- `CRON_SECRET`: texto aleatório longo (a Vercel envia-o ao chamar o cron).
- `RESEND_API_KEY`: chave de uma conta em resend.com.
- `RESEND_FROM` (opcional): remetente num domínio verificado, ex. `TradeMind <avisos@teudominio.com>`. Sem domínio, o Resend só envia para o email do dono da conta.
Sem estas variáveis o endpoint responde 401/503 e não faz nada.


## Eliminar a conta e dados legais
`api/account.ts` (POST `{action:"delete", confirm:"APAGAR"}`, autenticado): apaga as linhas do utilizador (`user_state`, `payments`, `subscriptions`, `ai_usage`, `history_usage`) e depois o utilizador no Supabase Auth com a chave de serviço. Se houver subscrição de cartão (Paddle) ativa, responde 409 `cancel_first`: o cliente cancela primeiro pelo recibo do Paddle. Precisa de `SUPABASE_SERVICE_ROLE_KEY` só no servidor (nunca no navegador nem no GitHub). Variáveis do navegador para os textos legais: `VITE_LEGAL_NAME`, `VITE_CONTACT_EMAIL`. A Vercel Hobby aceita 12 funções em `api/`; com esta ficam 12, sem folga para mais.
