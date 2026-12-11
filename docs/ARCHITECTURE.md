# Arquitetura do TradeMind 0.3.0

## Visão geral

- Frontend: React 18, TypeScript e Vite.
- Backend: Vercel Functions na pasta `api/`.
- Base de dados/autenticação: Supabase (PostgreSQL + Auth).
- IA: Vercel AI Gateway, com integração Claude na API de coach.
- Testes: Node test runner através de `tsx --test` (motores) e vitest + Testing Library (interface, `tests/ui/`).
- PWA: `public/manifest.webmanifest` e `public/sw.js` (rede primeiro). `src/ErrorBoundary.tsx` protege a interface de erros.

## Caminho de uma avaliação

1. O utilizador interage com os fluxos em `src/flows/` e ecrãs em `src/screens/`.
2. As respostas são normalizadas e avaliadas pelas funções determinísticas em `shared/`.
3. O veredicto, os bloqueadores e os limites não são calculados pelo texto da IA.
4. O plano e o diário são guardados localmente; com sessão Supabase, o estado sincroniza através de `user_state`.
5. A conversa livre com IA chama `api/coach.ts`; o fluxo guiado deve continuar utilizável sem IA.

## Pastas

| Caminho | Responsabilidade |
|---|---|
| `src/Root.tsx` | Composição e navegação principal |
| `src/screens/` | Ecrãs da aplicação |
| `src/flows/` | Fluxos de recolha e interação |
| `src/lib/` | Clientes e integrações frontend |
| `shared/` | Tipos, regras, cálculos e lógica determinística partilhada |
| `api/` | Endpoints serverless |
| `supabase/migrations/` | Alterações versionadas ao banco |
| `tests/` | Testes automatizados |
| `docs/` | Documentação funcional, técnica e operacional |

## Modos e alertas (0.4.0)

- `shared/modes.ts` define os parâmetros por modo (forex e binárias). O modo vive em `Profile.mode`; em falta conta como binárias.
- `shared/alerts.ts` calcula alertas a partir das entradas da sessão (`Entry.stake`, `Entry.planned`, `Entry.at`). A IA não participa.
- `shared/patterns.ts` agrega alertas e padrões para a revisão semanal.
- `api/history.ts` lê um print com o AI Gateway e devolve uma proposta validada por `shared/history.ts`. O trader confirma no ecrã antes de qualquer gravação.
- Não há integração com APIs de corretoras. Todas as operações entram por registo manual (WIN/LOSS) ou por print confirmado.

## Noite 1001

- `shared/night.ts` simula com `createSession` e `record`, o motor das sessões reais. Uma gestão nova entra na simulação sem código extra.
- Cada luz tem uma sorte fixa (semente 1001): mudar a entrada, a banca ou o acerto não troca os sorteios.
- Payout simulado: 85% nas binárias; no forex, o alvo do trader. As sessões reais continuam a usar o retorno que o trader escreve.
- Acerto de partida: o do diário, no mesmo modo, a partir de 100 entradas; antes disso a sorte (50% nas binárias, 100/(100+alvo) no forex).
- Mês: 20 dias, `sessionsPerDay` sessões, um stop loss fecha o dia; banca quebrada quando sobra 20% ou menos do ponto mais alto.
- O aviso sobre aumentar para recuperar só aparece na vista do mês e só mostra a percentagem de bancas quebradas, nunca valores (guardrail 11).
- Calcula-se no aparelho, aos bocados. Nada é enviado nem guardado, e a IA não participa.

## Princípios obrigatórios

- A IA pode conversar, resumir e apoiar reflexão; não pode substituir regras determinísticas de segurança.
- Validar dados no servidor; nunca confiar em pontuações ou limites calculados apenas no frontend.
- Nunca expor service role, tokens ou segredos no bundle frontend ou no Git.
- Aplicar RLS e verificar propriedade dos registos.
- Toda a alteração de esquema deve ter migration versionada e documentação.
- Não aplicar mudanças diretamente em produção sem revisão da branch, migration e deployment.

## Fluxo de entrega

1. Criar branch para a funcionalidade/correção.
2. Implementar código e testes.
3. Criar migration Supabase se necessário.
4. Atualizar documentos afetados e changelog.
5. Executar `npm test`, `npm run test:ui`, `npm run typecheck` (inclui `api/`) e `npm run build`.
6. Abrir PR com resumo, caminhos afetados, migration, riscos e evidência dos testes.
7. Validar Preview.
8. Só fazer merge/deploy de produção com aprovação explícita do responsável pelo projeto.
