# Catálogo de funcionalidades

Este catálogo descreve o que existe no código da branch `main` 0.3.0 e distingue implementação de validação operacional.

| Área | O que faz | Código principal | Estado conhecido |
|---|---|---|---|
| Conta | Registo, login e recuperação de palavra-passe | `src/screens/Auth.tsx`, `src/lib/supabase.ts` | Implementado; fluxo real deve ser testado |
| Check-in | Conversa guiada para recolher contexto antes da sessão, com escolhas por toque, seleção múltipla de contextos e resposta por voz | `src/flows/checkin.ts`, `src/screens/Chat.tsx`, `shared/checkin.ts` | Implementado; reconhecimento de voz e vozes disponíveis dependem do navegador/dispositivo |
| Companheiro | Conversa livre com IA, texto e voz do navegador | `src/screens/Chat.tsx`, `api/coach.ts`, `src/voice.ts` | Implementado no código; POST real depende da configuração Vercel |
| Veredicto | Calcula prontidão, limites e bloqueadores sem delegar decisão à IA | `shared/checkin.ts` | Lógica determinística; testar casos de fronteira |
| Plano | Capital, gestão e parâmetros da sessão | `src/screens/Plan.tsx`, `shared/management.ts` | Implementado localmente e sincronizado quando cloud configurada |
| Sessão | Acompanhar sessão e registar operações/resultado | `src/screens/Session.tsx`, `src/flows/io.ts` | Implementado; validar reconciliação de dados |
| Diário | Registo histórico de sessões e sentimentos | `src/screens/Diary.tsx`, `src/storage.ts` | Implementado |
| Evolução | Consultar padrões e evolução | `src/screens/Progress.tsx` | Implementado; verificar dados de amostra e cálculos |
| SOS | Fluxo de apoio quando o utilizador perde controlo | `src/screens/Sos.tsx` | Implementado |
| Estratégias | Cálculo de valores por método de gestão | `shared/management.ts` | Implementado; não implica garantia de resultado |
| Agenda | Horários, sessões por dia e lembretes | `shared/schedule.ts` | Implementado; notificações dependem do site aberto |
| Exportação | Exportar dados do utilizador | `src/flows/io.ts` | Implementado |
| Modo | Forex ou opções binárias, com tetos de risco e alertas próprios | `shared/modes.ts`, `src/screens/Plan.tsx`, `src/flows/setup.ts` | Implementado; limiares são hipóteses |
| Alertas de sessão | Valor acima do plano, losses seguidos, ritmo, fora de horário, excesso de entradas | `shared/alerts.ts`, `src/screens/Session.tsx` | Implementado; testado por unidade |
| Check-in rápido | ~30 s reaproveitando o último check-in seguro | `shared/checkin.ts` (`canReuse`), `src/flows/checkin.ts` | Implementado |
| Revisão semanal | Focos da semana e medida de processo | `shared/patterns.ts`, `src/screens/Progress.tsx` | Implementado |
| Importar histórico | CSV processado localmente ou print da corretora lido por IA; o trader revê e confirma as operações antes de guardar | `shared/trade-csv.ts`, `api/history.ts`, `src/screens/Importer.tsx`, `shared/history.ts` | CSV validado por testes e não é enviado à IA. A aba mantém o requisito atual de conta e consentimento de IA; formato varia por corretora. Foto depende de IA real |
| Retenção e sincronização | Sincronização opcional entre aparelhos; retenção padrão de 90 dias ou extensão explícita para 365 dias com conta | `src/screens/Account.tsx`, `src/storage.ts`, `src/sync.ts`, `supabase/retention.sql` | Implementado no cliente; a extensão de retenção só entra em vigor depois de atualizar o agendamento SQL no Supabase |
| Pessoa de confiança | Pedido de apoio manual depois de stop, partilhado pelo diálogo do aparelho ou copiado | `src/screens/Account.tsx`, `src/screens/Session.tsx`, `shared/support.ts` | Implementado; nunca envia automaticamente e não guarda telefone/e-mail. Partilha depende do navegador |
| Noite 1001 | Céu de mil luzes: simula a sessão ou o mês com a banca e a gestão do trader; explica a amostra e o acerto usado, compara cenário-base, prudente e hipótese própria; inclui compromisso diário de disciplina | `shared/night.ts`, `src/screens/Night.tsx`, `src/screens/Sky.tsx` | Implementado; cenário prudente usa o limite inferior Wilson 95% da taxa observada (não é previsão). O compromisso sincroniza no estado JSON da conta; animações respeitam movimento reduzido. Não testado com traders reais |
| Céu Duplo | Segundo céu sobre as mesmas sortes com os hábitos do diário (subir depois de loss, passar o stop); avisos ao vivo e adesão do dia; medições isoladas por modo de trading | `shared/duplo.ts`, `src/screens/Duplo.tsx` | Implementado; testado por unidade. Limiares e margens são hipóteses, não testados com traders reais |
| App instalável | Manifest, ícones e modo sem rede | `public/manifest.webmanifest`, `public/sw.js`, `src/main.tsx` | Implementado; testado com build de produção. Sem notificações push |
| Planos comerciais | Apresentar níveis e funcionalidades | `shared/plans.ts`, `src/Pricing.tsx` | Apresentação |
| Pagamentos | Multicaixa Express (AppyPay) e cartão (Paddle); ativação só pelo servidor | `api/pay.ts`, `api/paddle.ts`, `api/appypay.ts`, `src/Checkout.tsx`, `shared/billing.ts` | Código e testes de unidade feitos; falta ligar contas e validar no sandbox |

## Experiência visual

A camada visual transversal está documentada em [UI_SYSTEM.md](UI_SYSTEM.md). Os estilos partilhados cobrem a landing page, autenticação, navegação, check-in/chat, plano, sessão, diário, evolução, importação, SOS e planos. A renovação visual não altera o comportamento funcional destes módulos.

Noite 1001 e Céu Duplo partilham animação atmosférica e cintilação seletiva; ambas respeitam `prefers-reduced-motion`.

## Funcionalidades planeadas, mas não confirmadas no fluxo atual

- Teste de concentração separado, com tarefas objetivas.
- Teste de ansiedade/estado emocional separado.
- Bloqueio do gerenciamento até aprovação nos dois testes.
- Diário completo de cada operação com reconciliação automática do saldo.
- Renovação automática em Angola (Débito Direto) e bloqueio de funcionalidades por plano.
- Integração direta, somente de leitura, com APIs de corretoras; CSV e imagem são os métodos disponíveis.
- Pagamentos e gestão real de subscrições.

Não apresentar itens desta secção como funcionalidades já disponíveis. A sua implementação deve ser registada no changelog e movida para a tabela principal depois de ligada à interface e testada.


## Operação e faturação da IA

A configuração do AI Gateway, a autenticação OIDC, os créditos, os budgets e o diagnóstico dos erros estão documentados em `docs/AI_GATEWAY.md`. O saldo AI Gateway não é a subscrição comercial do TradeMind.


## Limite de losses: no total ou seguidos
No plano, com limite maior que 1, o trader escolhe como contar (`stopLossMode`: `total` ou `consecutive`). Em «seguidos», um win volta a contar do zero e um empate é ignorado. O Masaniello é sempre «total». Com o veredicto «Opera com travão» o limite do dia desce para 1 loss (guardado em `planStopLosses`, só para hoje) e o ecrã avisa disso. Planos já existentes ficam «total» (o plano fica bloqueado depois do primeiro dia).
