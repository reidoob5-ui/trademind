# TradeMind — Starter

Base inicial do TradeMind: React + Vite + TypeScript, Vercel Functions e Supabase (PostgreSQL).

## Executar localmente

Requisitos: Node.js 20+ e npm.

```bash
npm install
npm run dev
```

Para testar também as funções `/api`, executa `npm run dev:vercel`.

Testes dos motores: `npm test`. Testes de interface: `npm run test:ui`. Typecheck (inclui `api/`): `npm run typecheck`.

## Supabase

1. Cria um projeto Supabase.
2. Executa `supabase/schema.sql` no SQL Editor.
3. Copia `.env.example` para `.env.local` e preenche URL e chave anon.
4. Nunca coloques a chave `service_role` no frontend nem no GitHub.

O plano e o diário ficam no aparelho (localStorage) e, com conta, sincronizam pela tabela `user_state` (RLS).

## Companheiro (conversa, voz e IA)

- Plano, check-in e sentimentos são recolhidos em conversa (toque, escrita ou voz do navegador). Veredicto, valores e travões são sempre decididos pelo código em `shared/`.
- A conversa com guião funciona sem IA. A IA livre (`api/coach.ts`, Vercel AI Gateway) exige conta, consentimento e um cartão registado na Vercel para usar o crédito gratuito.
- Limite de uso: `supabase/migrations/20261208084425_ai_quota.sql` (80 mensagens por pessoa e 1500 no total, por dia).
- Gestões incluídas (`shared/management.ts`): mão fixa, % da banca, Soros 1 a 3, Soros Delta, Paroli, Oscar's Grind, Masaniello, Kelly (no máximo meio Kelly) e gestão própria por múltiplos. Todas só sobem depois de wins; martingale, Fibonacci, D'Alembert e Labouchere são recusados.
- Horários, sessões por dia e lembretes ficam no plano (`windows`, `sessionsPerDay`, `remind`). Cada sessão exige novo check-in. Os avisos só funcionam com o site aberto; o botão .ics põe os horários no calendário do telemóvel.
- Banca contínua (`shared/bank.ts`): a app guarda a banca de sessão para sessão. Se o trader escrever outro valor, pergunta porquê (recarga depois de perder, perda fora da app, depósito...) e responde como mentor; recarga depois de perder ou perda fora da app abrem a sessão seguinte em modo cautela. Deteta banca em risco ou quebrada e mostra a evolução. Depois de um stop, o plano fica bloqueado até ao dia seguinte.
- Modo forex ou opções binárias (escolhido no plano), com alertas de sessão por modo, check-in rápido e revisão semanal.
- Noite 1001 (`shared/night.ts`): mil formas possíveis de a sessão ou o mês acabar, com a banca, o modo e a gestão do trader, simuladas pelo mesmo motor das sessões. Nas binárias o payout simulado é sempre 85%; no forex usa o alvo do trader. Está numa aba própria, antes de abrir a sessão e durante a sessão. Não prevê o mercado.
- Importar histórico por CSV local (Data, Resultado/PnL e campos opcionais Hora/Entrada), sem enviar o CSV à IA nem usar credenciais de corretora; o trader revê as linhas antes de guardar. A aba Importar mantém o requisito de conta e consentimento de IA já aplicado ao fluxo de fotos; a foto também exige o Vercel AI Gateway.
- Retenção: 90 dias por padrão; com conta e escolha explícita em «Conta & dados», até 365 dias. O histórico sincroniza pela conta; os dados locais continuam disponíveis offline.
- Pessoa de confiança opcional: depois de um stop, o trader pode abrir a partilha de um pedido de apoio. Nada é enviado automaticamente; o nome fica guardado e o próprio trader escolhe o destinatário e confirma o envio.
- A escolha do plano é obrigatória para entrar, mas ainda não há cobrança.

## Vercel

Importa este repositório na Vercel e configura as variáveis de ambiente do `.env.example`. As funções em `api/` ficam disponíveis em `/api/...`.

## Guardrails

As dimensões, pesos e limiares em `shared/checkin.ts` são hipóteses iniciais de produto, não uma escala clínica validada. Bloqueadores de segurança prevalecem sobre os pontos. O TradeMind não é broker, não executa ordens, não fornece sinais e não promete rentabilidade.

## Contas (Supabase Auth)

1. Variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no ambiente da Vercel que serve o site.
2. Supabase → Authentication → Sign In / Providers → Email: ativo, com **Confirm email** ligado.
3. Supabase → Authentication → URL Configuration → Redirect URLs: adicionar o endereço do site seguido de `/**`.
4. Para enviar emails a utilizadores reais, configurar SMTP próprio em Supabase.

5. Correr, por esta ordem, `supabase/migrations/20261208000000_user_state.sql`, `20261208030000_ai_quota.sql` e `20261209000000_history_quota.sql` (esta última **antes** de publicar `api/history.ts`) no SQL Editor (e `supabase/retention.sql` para a limpeza automática).

Com a tabela criada, o plano e o diário sincronizam entre aparelhos. Sem ela, ficam só no aparelho.


## Documentação do projeto

A documentação oficial e o histórico de alterações vivem neste repositório:

- [Sistema visual](docs/UI_SYSTEM.md) — identidade, componentes, responsividade e regras de interface.
- [Catálogo de funcionalidades](docs/FEATURES.md) — o que cada módulo faz, onde está o código e o que ainda falta.
- [Histórico de alterações](docs/CHANGELOG.md) — versões, alterações, limitações e testes.
- [Arquitetura](docs/ARCHITECTURE.md) — estrutura do frontend, backend, IA e fluxo de dados.
- [Dados e segurança](docs/DATA_AND_SECURITY.md) — Supabase, RLS, retenção, quotas e verificações.
- [Regras fundamentais do produto](docs/PRODUCT_GUARDRAILS.md) — limites que a IA e o produto nunca devem ultrapassar.
- [Privacidade e termos (rascunho para revisão jurídica)](docs/PRIVACIDADE_E_TERMOS_RASCUNHO.md) — o que se recolhe, com quem se partilha e a retenção.
- [Pesquisa de base](docs/PESQUISA.md) — evidência, mercado e hipóteses de diferenciação.
- [Planos e preços](docs/PRICING.md) — proposta comercial e estado dos pagamentos.

**Regra de manutenção:** toda a funcionalidade nova, correção ou alteração de infraestrutura deve atualizar a documentação correspondente e o `docs/CHANGELOG.md` no mesmo PR/commit. O README é o ponto de entrada; não é o único registo.


## Operação do AI Gateway

Configuração OIDC/API key, créditos, budgets, erros de faturação e validação operacional: [docs/AI_GATEWAY.md](docs/AI_GATEWAY.md). O pagamento do AI Gateway não ativa automaticamente os planos Pro/Premium do TradeMind.
