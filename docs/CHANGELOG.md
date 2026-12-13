## 13 de dezembro de 2026 — limite de losses «seguidos» ou «no total», texto legal completo e controlo dos dados (em revisão)

- **Limite de losses.** O plano passa a perguntar como contar os losses quando o limite é maior que 1: «no total da sessão» (como até aqui) ou «só seguidos» (um win volta a contar do zero; um empate não conta nem interrompe). Novo campo `stopLossMode` no perfil (`shared/types.ts`, `lossesToStop` em `shared/management.ts`); planos antigos ficam «no total», e o Masaniello é sempre «no total». O contador, o resumo do plano, o Duplo e a conversa dizem qual dos dois modos vale.
- **Porque parava com 1 loss.** Quando o check-in dava o veredicto «Opera com travão», `createSession` baixava o limite para 1 loss sem avisar (regra já testada em `tests/engine.test.ts`). Agora o resultado do check-in e o ecrã da sessão dizem «hoje fecha no 1.º loss, em vez dos N do teu plano»; o plano guardado não muda (`planStopLosses`).
- **Termos e Privacidade completos** (`shared/legal.ts`, uma só fonte para a app e para os testes), incluindo as outras pessoas e as emoções de que o trader fala, dados sensíveis, IA, prestadores (Supabase, Vercel, Groq/Anthropic, AppyPay, Paddle, NOWPayments, Resend, Google Fonts), retenção, direitos, 18+, risco, pagamentos e reembolsos. Páginas em `#/termos` e `#/privacidade`; ligações no registo, no pagamento e em «Conta & dados». O registo exige confirmar 18+ e o tratamento dos dados emocionais. Variáveis: `VITE_LEGAL_NAME`, `VITE_CONTACT_EMAIL`. Continua a ser rascunho técnico: precisa de revisão jurídica.
- **Controlo dos dados em «Conta & dados»**: descarregar tudo (JSON), apagar tudo, ligar/desligar a IA nas conversas e **eliminar a conta** (`api/account.ts`: escreve APAGAR; apaga os registos e o utilizador no Supabase; se houver subscrição de cartão ativa, pede para cancelar primeiro).
- Os registos do servidor deixaram de incluir texto vindo da IA ou da resposta dos pagamentos/emails (`errorCode` em `api/_ai.ts`, números longos tapados em `api/pay.ts`).
- Testes: `stoploss-mode`, `account-api`, `legal`; o teste `setup-flow` nunca tinha passado e foi reescrito. Percurso completo testado num navegador (plano, check-in, três cenários de stop, páginas legais, separadores, SOS). Não testado: Supabase real, pagamentos reais, IA real, telemóvel real.

## 12 de dezembro de 2026 — Pagamento por cripto (NOWPayments) (em revisão)

- Novo meio de pagamento: cripto pela fatura do NOWPayments, 30 dias de cada vez, preço do plano em dólares (`api/crypto.ts`, `api/nowpayments.ts`, `shared/billing.ts`). Só ativa com aviso assinado, estado `finished`, mesma cobrança e mesmo valor. Migração `crypto` (fornecedor `nowpayments`, `checkout_url`). O estado dos pagamentos passou a ler-se também sem o AppyPay configurado.

## 12 de dezembro de 2026 — Painel de admin e funcionalidades por plano (em revisão)

- Funcionalidades por plano (`shared/access.ts`): teste de 7 dias com o Básico; Básico, Profissional e Premium abrem o que a tabela de docs/PAYMENTS.md diz; sem plano, só pagar. Separadores com a etiqueta do plano que precisam e um painel «Fora do teu plano». IA barrada também no servidor (402). Só se aplica com `VITE_ENFORCE_PLANS=1`.
- Painel de admin (`api/admin.ts`, `src/screens/Admin.tsx`) para os emails em `ADMIN_EMAILS`: contas, plano e validade, pagamentos, uso da IA, dar/retirar plano, bloquear. Só dados da conta; ações em `admin_log`.

## 12 de dezembro de 2026 — Pagamentos: Multicaixa Express (AppyPay) e cartão (Paddle) (em revisão)

- Aba **Planos** com «Ativar um plano»: em Angola, pedido por Multicaixa Express (30 dias de cada vez, sem renovação automática); fora de Angola, cartão pelo Paddle. Preço em kwanzas calculado no servidor.
- O plano só é ativado pelo servidor: o AppyPay é consultado pelas credenciais do servidor (o aviso do AppyPay não é confiado) e o webhook do Paddle exige assinatura válida, com eventos de uma só vez. Migração `payments` (tabelas `payments`, `webhook_events`; `subscriptions` só de leitura para o cliente, com RLS; retirados privilégios desnecessários). Ver docs/PAYMENTS.md para as variáveis e o que falta validar.
- Sem credenciais configuradas, os botões mostram «em breve» e nada é cobrado.
## 11 de dezembro de 2026 — evidência da Noite 1001, disciplina e coerência do Duplo (em revisão)

- A Noite 1001 explica de forma visível de onde vem a taxa de acerto, o modo, o número e período das operações e as entradas importadas. Com menos de 100 operações decisivas, usa a referência neutra já existente; com amostra suficiente, mostra taxa observada e intervalo Wilson de 95%.
- O trader pode comparar o cenário-base, o cenário prudente (limite inferior do intervalo, mantido fixo na simulação) e uma taxa «e se» escolhida por si. Os intervalos representam incerteza da estimativa observada, não resultados futuros; cada céu continua a ser cenário, não previsão.
- Os cartões mostram contagens das mil simulações e deixam mais explícito o efeito do plano. A Noite 1001 e o Duplo ganharam animação atmosférica/cintilação seletiva, com respeito por `prefers-reduced-motion`.
- O trader pode escolher uma regra pessoal para o dia; fica no estado de utilizador, sincronizado com a conta, e reaparece durante/ao fechar a sessão. Não há migração: a sincronização existente guarda `user_state` como JSON.
- As medições do Duplo, os avisos ao vivo, a comparação de sequências e o boletim do fecho passam a usar apenas sessões do mesmo modo (Forex ou binárias), evitando misturar comportamentos e taxas incompatíveis.
- Testes acrescentados para intervalos, cenários, compromisso/sincronização e isolamento por modo. Não testado com traders reais nem publicado em produção.

## 11 de dezembro de 2026 — importação CSV, continuidade e apoio de confiança (em revisão)

- O Diário passa a aceitar CSV local com data e resultado/PnL obrigatórios e hora/entrada opcionais; revê, corrige e confirma as operações, sem enviar o ficheiro a IA ou pedir credenciais da corretora. A aba Importar mantém o requisito de conta e consentimento de IA já existente.
- Os ficheiros são agrupados por data e o saldo é encadeado a partir da banca inicial indicada. Importar novamente datas já existentes pede confirmação e substitui apenas os registos importados dessas datas.
- «Conta & dados» permite manter o histórico por 90 dias ou, com conta e escolha explícita, até 365 dias. O script `supabase/retention.sql` precisa ser atualizado no SQL Editor para o cron respeitar o período anual.
- O trader pode guardar o nome de uma pessoa que aceitou receber um pedido de apoio. Depois de um stop, a partilha só abre por ação manual; o destinatário e o envio são confirmados no aparelho. Não se guarda telefone nem e-mail.
- Adicionados testes de parsing CSV, retenção, sincronização de preferências e mensagem de apoio. Ainda não testado com exportações reais de corretoras nem validado com traders.

## 11 de dezembro de 2026 — Céu Duplo (em revisão)

- A Noite 1001 passa a desenhar-se duas vezes sobre as mesmas mil sortes: o céu do plano e o do **Duplo** (`shared/duplo.ts`), que age como o diário mostra que o trader age. Selector «Plano, Duplo, Os dois», também antes de abrir a sessão. Código determinístico, sem IA.
- Só entram hábitos que mexem na banca por contas: subir o valor depois de um loss e passar o stop (e mais entradas por sessão). Ritmo e hora ficam só como avisos. «Passar o stop» só é conhecido por `followedPlan === false` ou por prints importados.
- Mostra o que aprendeu em frases com a evidência e a margem (Wilson 95%), com sliders para o trader corrigir e «voltar ao medido». Hábito pessoal só liga com dados suficientes (hipóteses: 30 entradas depois de um loss, 10 stops); antes disso, Duplo genérico claramente marcado.
- «O hábito que mais pesa»: tira um hábito de cada vez sobre a mesma sorte. Premissas à vista (acerto com margem, payout, sorteios independentes, sem custos, 90 dias, cenário amigável) e «e se o acerto cair».
- Na sessão, depois de um loss: «Nas últimas N vezes aqui, subiste o valor K. Quem sobe aqui quebra a banca em X% das mil sortes; quem segue o plano, em Y%», só percentagens, com botão para a pausa de 1 minuto; calado perante sinais de desespero.
- No fecho do dia: adesão ao plano, Duplo a encolher (7 dias contra 7) e boletim (previsto contra o que aconteceu). Retenção de 90 dias inalterada.

## 11 de dezembro de 2026 — só se opera no horário de trader (em revisão)

- Com horários definidos no plano, fora deles não há check-in nem abertura de sessão: o ecrã mostra "O teu dia de trader ainda não começou" e o próximo horário (`inside`, `opening` em `shared/schedule.ts`). Sem horários definidos não há restrição. Uma sessão aberta que ultrapasse o horário mostra um aviso para fechar; o botão da próxima sessão fica desativado fora do horário. Diário, Evolução, Noite 1001 e Conversar continuam disponíveis.
- Os horários podem ser editados em «Meu plano»; ainda não há regra a travar essa edição fora do horário.

## 11 de dezembro de 2026 — sessão fechada guardada e visível (em revisão)

- O dia continua a virar à meia-noite (00:00) e o stop de uma sessão continua a fechar o dia. A sessão pertence ao dia em que começou (`tradingDay`, pela hora de início).
- A sessão fechada mostra que ficou guardada no Diário, quando o novo dia começa e um botão "Ver no Diário". Corrige a sensação de ficar preso no ecrã da sessão fechada.

## 11 de dezembro de 2026 — microfone manual e leitor só por mensagem (em revisão)

- O microfone volta a ouvir só quando o trader toca, uma resposta de cada vez (retirada a automação). O leitor "Ouvir a conversa" foi retirado: ficam o botão de áudio em cada mensagem e, no topo, o botão "Falar" do modo conversa por voz.

## 10 de dezembro de 2026 — modo conversa por voz (em revisão)

- Botão "Falar" no chat guiado e na aba Conversar: a app lê cada pergunta, abre o microfone sozinha e ouve a resposta. Neste modo só aparecem as mensagens e um microfone grande, sem caixa de escrita nem opções (as opções são ditas em voz). "Terminar" volta ao modo normal. Usa as vozes do navegador. Se o microfone for negado, sai do modo sozinho.

## 10 de dezembro de 2026 — leitor da conversa (em revisão)

- O chat volta a ter áudio, mas só por toque: um botão em cada mensagem do companheiro e um leitor "Ouvir a conversa" (pausar, continuar, parar) que lê as mensagens dele por ordem. Não há leitura automática. Voz do navegador, sem custos.

## 10 de dezembro de 2026 — visual suave (em revisão)

- Novo tema `src/soft.css`: tons neutros, superfícies calmas, botões e campos em pílula, separadores simples, sem brilhos nem grelha. No chat, a IA fala em texto corrido com um pequeno ícone, os teus textos aparecem em balão suave e a caixa de escrita é uma pílula. Só apresentação; nenhuma lógica alterada. Produção não alterada.
## 11 de dezembro de 2026 — Noite 1001 (em revisão)

- Nova aba **Noite 1001**: um céu de mil luzes com as formas possíveis de a sessão (ou um mês de 20 dias) acabar, com a banca, o modo, a gestão e os stops do trader.
- Antes de abrir a sessão, o céu usa a banca escrita e o travão do dia. Durante a sessão, apaga as luzes que tiveram outros resultados e mostra o que fica se parar agora.
- Nas binárias a simulação usa sempre payout de 85%. O registo das sessões reais não muda: o trader continua a escrever o retorno.
- «O último véu» compara o acerto do diário com o necessário para empatar e só conclui com 100 entradas ou mais.
- `masanielloModel` passa a guardar a tabela já calculada: mesmos resultados, simulação cerca de 20 vezes mais rápida.
- Sem migrations, sem IA e sem dados novos guardados. Testes em `tests/night.test.ts` e `tests/ui/night.test.tsx`. Visto num ecrã de telemóvel emulado; não testado no Preview da Vercel nem com traders reais. Produção não alterada.

## 11 de dezembro de 2026 — token OIDC no companheiro IA (em revisão)

- `api/coach.ts` passa a ler o token OIDC do cabeçalho `x-vercel-oidc-token`, onde a Vercel o entrega às funções. `AI_GATEWAY_API_KEY` continua com prioridade e `VERCEL_OIDC_TOKEN` fica para uso local. Corrige a entrada de 9 de dezembro sobre o cabeçalho. Ainda não testado num deployment real. Produção não alterada.

## 10 de dezembro de 2026 — microfone automático (em revisão)

- As respostas do chat deixam de ser lidas em voz alta e os botões de áudio foram retirados; o microfone mantém-se.
- Ao tocar uma vez no microfone, este passa a abrir sozinho em todas as perguntas seguintes (conversas guiadas, Conversar e sentimento depois de cada WIN/LOSS), até o trader tocar de novo para desligar. Espera que a app acabe de falar antes de ouvir e desliga-se sozinho se o navegador negar o microfone. Sem alterações de dados nem de IA. Produção não alterada.

## 10 de dezembro de 2026 — sono por texto e aba Conversar (em revisão)

- O check-in aceita o sono em texto ou voz livres ("dormi das 20h às 6h", "5 horas e meia", "mais de 6"). As horas são calculadas pela app (`shared/sleep.ts`), sem IA, e só depois classificadas em menos de 4h, 4 a 6h ou mais de 6h. Se não percebe, pede para tocar numa opção.
- Nova aba **Conversar**: conversa livre com o companheiro (mentor e gestão emocional), só com IA ativa. O histórico fica apenas na memória do ecrã. Usa a mesma autenticação e quota diária de IA; envia um resumo curto do plano, horários, estado da banca e padrões (nunca saldos nem valores em dinheiro).
- A IA na conversa livre não decide nada: contas da banca, entradas e veredictos continuam no código. Sinais de desespero mostram a mensagem fixa de apoio sem chamar a IA. Sem sinais, previsões ou promessas de lucro.
- Testes novos em `tests/sleep.test.ts`. Não testado com um modelo real (AI Gateway ainda sem créditos). Produção não alterada.

## 9 de dezembro de 2026 — autenticação e faturação AI Gateway (em revisão)

- A função `api/coach.ts` usa `AI_GATEWAY_API_KEY` quando configurada e, em Vercel, passa a usar a variável de ambiente `VERCEL_OIDC_TOKEN` como fallback correto; deixa de procurar um cabeçalho de pedido não garantido.
- Os budgets AI Gateway esgotados são distinguidos de saldo sem créditos e de verificação de pagamento.
- Os erros do AI Gateway são classificados: saldo insuficiente (402), verificação de pagamento necessária (403), limite (429), autenticação (401) e indisponibilidade genérica.
- A interface orienta o trader para a ação correta sem expor detalhes internos; a conversa mantém o modo guiado como fallback.
- Adicionados testes unitários para as mensagens de erro e runbook `docs/AI_GATEWAY.md`.
- O cartão e os créditos são geridos pela equipa Vercel. Não guardar dados de cartão no TradeMind nem no Supabase.
- Supabase permanece sem alterações de schema: a quota diária existente continua independente dos créditos AI Gateway. A tabela `subscriptions` existente não implica que pagamentos Pro/Premium estejam integrados.
- A leitura das configurações de projeto e dos budgets Vercel está bloqueada por 403 nesta sessão; OIDC, cartão, saldo, budgets e logs ainda precisam de validação no dashboard.
- Na primeira execução desta revisão, os 50 testes unitários e 5 testes de interface passaram; o typecheck detetou uma importação redundante, já removida. A nova execução CI para o commit corretivo ainda aguarda resultado. Preview permanece pendente; produção não foi alterada.

# Histórico de alterações do TradeMind

## 9 de dezembro de 2026 — diagnóstico IA e scroll do chat (em revisão)

- A conversa mantém o scroll no interior da lista de mensagens, sem deslocar a página inteira ao chegar uma nova resposta; o painel e o campo de escrita ficam organizados em coluna no telemóvel.
- O endpoint do companheiro regista falhas de autenticação da quota, ausência de credencial do AI Gateway, timeouts e respostas inválidas sem expor tokens.
- A ausência de credencial do AI Gateway passa a devolver um erro explícito no servidor em vez de enviar um cabeçalho Bearer inválido.
- A causa concreta da indisponibilidade mostrada na captura ainda não foi confirmada: a consulta às configurações e aos logs do projeto Vercel foi recusada com 403. É necessário validar as variáveis e a configuração OIDC no projeto.
- Build e testes desta revisão ainda aguardam CI; Preview e inspeção visual após a correção continuam pendentes.

## 9 de dezembro de 2026 — diálogo guiado por toque e voz (em revisão)

- O check-in permite marcar vários contextos de vida numa única pergunta, confirmar a seleção e continuar com perguntas específicas apenas para os contextos escolhidos.
- Respostas de escolha múltipla aceitam seleção por toque ou várias opções ditas ao microfone; respostas únicas continuam com um toque.
- A voz do navegador passa a preferir uma voz portuguesa instalada e uma cadência ligeiramente mais pausada. A naturalidade continua limitada pelas vozes do dispositivo.
- O prompt do companheiro IA foi afinado para português natural de Angola, acolhimento sem frases repetidas, perguntas curtas e opções contextuais.
- A IA mantém autenticação, quota e acesso existentes; não foi criado um caminho gratuito nem alterada a cobrança.
- CI do GitHub passou no head `0fb4e956f12ecac9a34c01c85de2193e33a21c42` (run 43). O check Vercel para esse head ainda estava pendente na última consulta; a inspeção visual do Preview em desktop/mobile continua pendente.

## 9 de dezembro de 2026 — refinamento profissional da interface (em revisão)

- Substituídos os emojis funcionais do chat por ícones vetoriais Lucide para microfone, parar gravação, envio e áudio.
- Adicionado controlo de reprodução individual nas respostas da IA, mantendo a opção de voz automática.
- Refinados composer, bolhas de conversa, botões, navegação, cartões, tabelas e geometria de cantos; melhorados estados hover, foco, toque e responsividade.
- Sem alterações à lógica de trading, prontidão, cálculos, dados, autenticação, APIs ou integrações.
- CI do GitHub passou no head atual (run 43). O check Vercel ainda estava pendente na última consulta; validação visual manual em desktop/mobile continua pendente.


## 9 de dezembro de 2026 — renovação visual (PR #2)

- Camada visual premium aplicada por CSS sobre os ecrãs e componentes existentes: landing, autenticação, navegação, check-in/chat, plano, sessão, diário, evolução, importação, SOS e planos.
- Complementados estilos de componentes usados nos fluxos atuais (`chat`, `question`, `breathe`, `helper` e estados associados) sem editar componentes React, funções, motores, APIs, persistência, autenticação ou dados.
- Mantidos os estilos anteriores em `src/styles.css`; a nova camada está em `src/app.css` e `src/pricing.css`.
- Responsividade, foco visível, estados de risco e `prefers-reduced-motion` preservados.
- Validação: CI reportou Vercel deployment success; inspeção visual manual do Preview em desktop/mobile ainda pendente. Nenhuma publicação em produção feita por esta alteração.

Este ficheiro regista as alterações funcionais e técnicas publicadas no repositório. Cada atualização deve indicar o que mudou, onde encontrar o código, o efeito para o utilizador, as alterações de dados/infraestrutura e o estado de validação.

## 0.4.0 — 9 de dezembro de 2026 (branch `feat/modo-forex-binarias-e-companheiro`, por rever)

### Experiência e funcionalidades
- **Modo forex ou opções binárias** no plano (`shared/modes.ts`). Cada modo tem teto de risco próprio (binárias 10 %, forex 5 %), rótulos próprios e parâmetros de alerta próprios. Planos sem modo continuam a funcionar como binárias.
- **Valor real da entrada** na sessão: «Entrei com outro valor». No forex também se pode indicar o resultado real em valor. Sem preencher, usa-se o valor do plano.
- **Alertas em tempo real** (`shared/alerts.ts`), calculados só a partir dos dados da sessão: valor acima do plano (perigo se foi logo depois de um loss), 2 e 3 losses seguidos, ritmo acelerado, entrada fora dos horários do plano e excesso de entradas.
- **Pergunta de sentimento só quando faz sentido**: depois de um loss ou de 3 wins seguidos, com 3–4 opções e «Agora não».
- **Check-in rápido** (`canReuse` em `shared/checkin.ts`, `src/flows/checkin.ts`): sentimento, sono e substâncias perguntam-se sempre; o resto confirma-se com um toque. Só se oferece com um check-in dos últimos 7 dias sem bloqueador, sem desespero e sem dinheiro urgente.
- **Revisão da semana** em Evolução: 1 ou 2 focos concretos escolhidos por regras, e medida de processo (entradas dentro do valor do plano), nunca de lucro.
- **Novos padrões pessoais**: desempenho depois de 2 losses seguidos e subidas de valor depois de loss (mínimo 3 casos).
- **Importar histórico por foto** (`api/history.ts`, `src/screens/Importer.tsx`, `shared/history.ts`): a IA propõe as operações lidas do print e o trader corrige e confirma cada linha. Guardado como sessão fechada e marcada «importado», que não conta para os limites do dia nem para a sequência.

### Segurança e lógica de produto
- Nenhuma ligação a APIs não oficiais de corretoras. Decisão registada: o produto não pede nem guarda credenciais de corretoras.
- Os alertas e os focos são código determinístico; a IA só lê o print e conversa.
- `profileErrors` recusa um `mode` desconhecido; `modeOf` trata qualquer valor inválido como binárias, sem rebentar.

### Backend e dados
- Novo endpoint `POST /api/history` (autenticado, com quota própria: 10 prints por conta e 300 no total, por dia, migration `20261209000000_history_quota.sql`). Aceita só JPEG/PNG/WebP até cerca de 3 MB em base64 e confirma pelos primeiros bytes que o tipo declarado é o real (`imageKind`). A imagem não é guardada.
- Sem migrations: o estado continua em `user_state` (JSON). `Day.imported` e `check.answers` são campos novos opcionais.

### Limitações conhecidas
- Os limiares dos alertas (ritmo, excesso de entradas, tetos de risco por modo) são hipóteses de produto, não validadas.
- O ritmo mede o momento em que o resultado é registado, não a abertura da entrada. É um sinal aproximado.
- O forex usa um alvo médio em % do risco; o resultado real só entra se o trader o indicar.
- A leitura de prints **não foi testada com o Vercel AI Gateway real** nem com prints reais de corretoras. Precisa de teste manual antes de a anunciar.
- **Ordem de deploy:** aplicar a migration `20261209000000_history_quota.sql` no Supabase **antes** de publicar `api/history.ts`; sem ela o endpoint responde 401.
- Se o trader aumentar o valor, as progressões (Soros, Paroli) partem do valor realmente usado.

### Qualidade, segurança e privacidade (mesma branch)
- **Cabeçalhos HTTP** em `vercel.json`: `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` (só o microfone fica permitido, para a voz) e HSTS. **Não** foi adicionada Content-Security-Policy: precisa de ser desenhada e testada com o domínio real do Supabase e as fontes do Google.
- **Consentimento de IA** alargado aos prints do histórico (texto no passo de consentimento do plano).
- **Rascunho de privacidade e termos** em `docs/PRIVACIDADE_E_TERMOS_RASCUNHO.md`, com campos `[PREENCHER]` e `[CONFIRMAR]`. É um rascunho técnico: exige revisão jurídica antes de lançar.
- **`ErrorBoundary`**: se um ecrã rebentar, aparece uma mensagem e um botão para recarregar, em vez de página em branco.
- **Typecheck também de `api/`** (`tsconfig.api.json`, incluído em `npm run typecheck` e `npm run build`). Apanhou dois sítios onde a resposta do gateway não estava tipada, incluindo código já existente em `api/coach.ts`; corrigidos.
- **CI** passa a usar `npm ci` (com `package-lock.json`), `npm test` e `npm run test:ui`.
- **App instalável (PWA)**: manifest, ícones e service worker conservador (`public/sw.js`): a rede tem sempre prioridade, a cache só serve sem rede, e `/api` e outros domínios nunca passam pela cache. Em produção a app abre sem rede com a última versão carregada.

### Testes
- `npm test`: 39 testes (25 anteriores + 14 novos em `tests/companion.test.ts`), todos a passar.
- `npm run test:ui`: 5 testes de interface do ecrã de sessão (vitest + Testing Library), todos a passar.
- `npm run typecheck` e `npm run build` limpos. Verificado no navegador com o build de produção: sessão com alertas e modo sem rede.
- Falta: teste manual do POST autenticado em `/api/coach` e `/api/history`, da leitura de prints reais, da sincronização entre dois aparelhos e de ecrãs em telemóvel físico.
- Não coberto: notificações push com o site fechado (o service worker atual não as faz), Content-Security-Policy, monitorização de erros em produção (por exemplo Sentry) e operações numa tabela própria em vez do JSON único de `user_state`.

## 0.3.0 — 9 de dezembro de 2026

### Experiência e funcionalidades
- Check-in adaptativo conduzido por conversa, com fluxo guiado disponível sem IA.
- Companheiro de conversa por texto e voz do navegador.
- Diário de trading com registo de resultado e estado emocional.
- Ecrãs de plano, sessão, diário, evolução, chat e SOS.
- Estratégias de gestão: mão fixa, percentagem da banca, Soros 1–3, Soros Delta, Paroli, Oscar's Grind, Masaniello, Kelly limitado a meio Kelly e gestão própria por múltiplos.
- Configuração de horários, número de sessões por dia e lembretes.
- Exportação de dados.
- Banca contínua entre sessões: a app guarda a banca; se o trader escrever outro valor, pergunta porquê (recarga depois de perder, perda fora da app, depósito, saque, correção) e responde com mensagens fixas de mentor. Recarga depois de perder ou perda fora da app abrem a sessão seguinte em modo cautela.
- Banca e retorno por win escritos pelo trader a cada sessão; nunca assumidos.
- Estado da banca (atenção, perigo, quebrada) com sugestão de pausa e de refazer o plano, e curva de evolução separando trading de depósitos e saques.
- Depois de um stop, o plano fica bloqueado até ao dia seguinte.
- Escolha de plano antes de entrar; cobrança ainda não implementada.

### Segurança e lógica de produto
- Veredictos, pontuações, limites e bloqueadores continuam a ser calculados por código determinístico em `shared/`; a IA não decide se o utilizador está apto a operar.
- O sistema não é broker, não executa ordens, não fornece sinais e não promete rentabilidade.
- Estratégias que aumentam a entrada para recuperar perdas são recusadas.
- Depois de atingir o stop diário, não se deve iniciar nova sessão no mesmo dia.

### Backend e dados
- Autenticação Supabase e sincronização opcional do plano/diário através de `user_state`.
- RLS para isolar dados por utilizador.
- Retenção automática agendada para apagar registos antigos de `user_state`.
- API de coach com Vercel AI Gateway e modelo Claude Haiku 5.5.
- Quota diária de IA: 80 mensagens por utilizador e 1.500 mensagens no total, segundo a migration de quota.

### Limitações conhecidas nesta versão
- O fluxo de prontidão é agora adaptativo/conversacional; os dois testes independentes de concentração e estado emocional planeados anteriormente ainda precisam de ser reintegrados e validados no fluxo atual.
- A sincronização cloud cobre o estado serializado em `user_state`; não assumir que todas as entidades do antigo esquema estão ligadas à interface.
- Os lembretes locais dependem de o site estar aberto; o ficheiro .ics permite adicionar horários ao calendário.
- A escolha de plano não equivale a uma subscrição paga.
- A IA real depende de configuração válida no Vercel AI Gateway, consentimento do utilizador e acesso à conta.
- Os pesos e limiares do check-in são hipóteses de produto, não escalas clínicas validadas.

### Verificação conhecida
- Build/TypeScript do commit `4ae6414` passou no workflow do GitHub consultado em 9 de dezembro de 2026.
- A página pública `https://trademind-gold.vercel.app` respondeu HTTP 200 na verificação.
- A rota `/api/health` respondeu HTTP 200.
- A rota `/api/coach` respondeu 405 a GET, compatível com endpoint que espera POST; isto não substitui um teste POST autenticado.
- Não foi possível confirmar, nesta revisão, a execução real do Claude nem todas as variáveis privadas da Vercel.

## Histórico anterior

### 0.2.x — fundação de prontidão e gestão
- Check-in adaptativo e veredicto de prontidão.
- Bloqueadores de segurança com precedência sobre a pontuação.
- Primeira fundação de autenticação, persistência e sincronização Supabase.
- Testes independentes de concentração e estado emocional e porta para o plano de gestão foram implementados numa branch de desenvolvimento anterior; não estavam ligados ao fluxo do `main` 0.3.0 na revisão de 9 de dezembro.

---

## Regra para as próximas versões

Nenhuma alteração funcional deve ser considerada concluída sem:
1. Atualizar este changelog.
2. Atualizar `docs/FEATURES.md` se a capacidade, fluxo ou limitação mudar.
3. Atualizar `docs/ARCHITECTURE.md` se a arquitetura ou integração mudar.
4. Atualizar `docs/DATA_AND_SECURITY.md` e incluir migration quando dados, permissões, RLS ou retenção mudarem.
5. Atualizar `README.md` se mudar a forma de instalar, configurar ou executar.
6. Registar testes executados e os que ainda faltam.
7. Incluir tudo no mesmo commit/PR da alteração funcional sempre que possível.
