# TradeMind — Planos e preços (rascunho v0.1)

Fonte única dos planos no código: `shared/plans.ts`. A página de preços (`src/Pricing.tsx`) lê esse ficheiro, por isso alterar preços ou funcionalidades faz-se num só sítio.

## Planos

| | Básico | Profissional | Premium |
|---|---|---|---|
| **Preço mensal** | 10 $ | 22 $ | 32 $ |
| Check-in pré-sessão (2 min) | Sim | Sim | Sim |
| Veredicto de prontidão com motivos | Sim | Sim | Sim |
| Alertas de segurança (bloqueadores) | Sim | Sim | Sim |
| Histórico | 7 dias | Completo | Completo |
| Evolução por área (gráficos) | — | Sim | Sim |
| Diário de sessões e cumprimento do plano | — | Sim | Sim |
| Alertas mais frequentes do utilizador | — | Sim | Sim |
| Relatório semanal de disciplina | — | — | Sim |
| Limites de risco pessoais + lembrete pré-sessão | — | — | Sim |
| Exportação de dados (CSV e PDF) | — | — | Sim |
| Suporte prioritário | — | — | Sim |

**Estado atual:** as funcionalidades da tabela ainda não estão separadas por plano. A aplicação tem conta e sincronização, com retenção padrão de 90 dias e extensão opcional até 365 dias; faltam pagamentos reais e suporte prioritário (precisa de um canal real).

## Princípios

1. Os planos diferem por **acompanhamento e ferramentas**, nunca por promessas de resultados financeiros (guardrail 7).
2. Os alertas de segurança ficam em **todos** os planos, incluindo o Básico. Segurança não é funcionalidade paga.
3. Não se usa linguagem como «ganha mais», «lucra» ou «melhora os teus resultados» em nenhuma página de preços ou anúncio.

## Antes de começar a cobrar

Ordem sugerida:

1. **Autenticação e RLS** no Supabase, com consentimento e política de retenção (guardrail 9). Sem isto não se guarda histórico.
2. **Histórico de avaliações**, que desbloqueia a maior parte do valor dos planos pagos.
3. **Pagamentos** (ver [PAYMENTS.md](PAYMENTS.md): AppyPay para Angola, Paddle para o estrangeiro). Confirmar que meio de cobrança funciona para utilizadores em Angola, porque nem todos os processadores aceitam empresas ou cartões locais. Alternativas a avaliar: revendedores de software que tratam do pagamento e dos impostos, ou meios locais. Decidir isto antes de fixar preços em dólares.
4. **Termos de uso e política de privacidade**, porque os dados descrevem o estado emocional do utilizador.
5. **Reembolso e cancelamento** claros.

## Perguntas em aberto

- Haverá **plano gratuito** ou período de teste? Ajuda a conseguir os primeiros utilizadores e a validar se alguém paga.
- Haverá **desconto anual**? Exemplo a testar: 2 meses grátis ao pagar 12.
- Os preços em dólares são acessíveis para o público-alvo em kwanzas? Validar com utilizadores reais antes de lançar.
- Os pesos e limiares da pontuação continuam a ser hipóteses (guardrail 8). Convém validar com utilizadores antes de os usar como argumento de venda.
