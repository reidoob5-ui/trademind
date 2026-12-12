# AI Gateway — configuração e operação

Este documento descreve como o companheiro IA do TradeMind usa o Vercel AI Gateway. A faturação do AI Gateway é separada dos planos comerciais do TradeMind.

## Caminho de autenticação

A função `api/coach.ts` chama `https://ai-gateway.vercel.sh/v1/chat/completions` e usa, por ordem:

1. `AI_GATEWAY_API_KEY`, se uma chave de gateway dedicada estiver configurada;
2. Token OIDC do deployment, quando OIDC está ativo no projeto: nas funções em produção e Preview chega no cabeçalho `x-vercel-oidc-token`; em local usa-se `VERCEL_OIDC_TOKEN` (`vercel env pull`).

Não usar cabeçalhos enviados pelo navegador como fonte de credenciais do Gateway (a única exceção é `x-vercel-oidc-token`, que é a Vercel que acrescenta ao pedido). Não expor nenhuma destas credenciais ao frontend, ao GitHub ou aos logs.

A função também valida a sessão Supabase do trader e consome a quota diária `consume_ai_quota()` antes de chamar o modelo. A quota da aplicação e o saldo/budget do Gateway são controlos independentes: ambos têm de permitir o pedido.

## Ativar faturação/créditos

1. Abrir a equipa correta na Vercel e entrar em **AI Gateway**.
2. Consultar o saldo de AI Gateway Credits.
3. Registar um método de pagamento válido para a verificação da equipa e acesso aos créditos gratuitos, quando elegível.
4. Se o saldo não for suficiente, comprar manualmente um pequeno pacote de créditos.
5. Manter o auto top-up desligado até existir um orçamento deliberado.
6. Configurar um budget de equipa/projeto com alertas antes de disponibilizar a IA aos utilizadores.

O preço depende do modelo, fornecedor e tokens. Verificar os preços atuais no catálogo antes de comprar créditos. A compra de créditos muda a equipa para o nível pago e pode substituir a elegibilidade para os créditos gratuitos mensais; confirmar o ecrã de pagamento antes de concluir.

Documentação oficial: https://vercel.com/docs/ai-gateway/pricing

## Erros apresentados ao trader

| Resposta do Gateway | Código interno | Comportamento |
|---|---|---|
| HTTP 402 / `insufficient_funds` | `insufficient_funds` | Orienta o administrador a adicionar créditos |
| HTTP 402 / `quota_for_entity_exceeded` | `budget_exceeded` | Orienta o administrador a rever o budget |
| HTTP 403 / `customer_verification_required` | `customer_verification_required` | Orienta o administrador a validar o método de pagamento na Vercel |
| HTTP 429 | `rate_limited` | Informa que o limite foi atingido e mantém o modo guiado |
| HTTP 401 | `auth` | Orienta a renovar sessão/configuração de autenticação |
| Rede, timeout ou outros erros | `ai_unavailable` | Mantém o modo guiado e evita expor detalhes internos |

Os logs registam apenas o estado, o código classificado e o identificador do pedido Vercel; não devem guardar tokens, cabeçalhos de autorização, prompts ou respostas privadas.

## Supabase e planos TradeMind

A quota diária continua em Supabase e não depende da faturação Vercel. Não é necessária uma migration Supabase para adicionar o cartão ou comprar AI Gateway Credits.

A base de dados contém uma tabela `subscriptions` com planos e estados, mas isso, por si só, não constitui integração de pagamentos. A faturação do AI Gateway não ativa automaticamente planos Pro/Premium do TradeMind. Uma futura subscrição do produto precisa de um fornecedor de pagamentos, webhooks autenticados e políticas de atualização de subscrição próprias.

## Validação operacional

Depois de registar o método de pagamento/créditos:

1. Fazer login no TradeMind.
2. Iniciar uma conversa que use IA.
3. Confirmar uma resposta real do modelo.
4. Abrir AI Gateway Logs e confirmar o pedido, modelo, provider, status, tokens e custo.
5. Confirmar que os erros de quota Supabase continuam a bloquear pedidos quando o limite da aplicação é atingido.

Não declarar a IA operacional apenas porque o cartão foi guardado ou porque o deployment passou no build.

## Alternativa: Groq (sem cartão da Vercel)

Se existir a variável `GROQ_API_KEY` na Vercel, `api/_ai.ts` envia os pedidos de IA para o Groq (`https://api.groq.com/openai/v1/chat/completions`) em vez do AI Gateway. Sem ela, tudo funciona como antes.

- `GROQ_MODELS` (opcional): lista por ordem de preferência, separada por vírgulas; se um falhar, tenta o seguinte. Por defeito `openai/gpt-oss-120b,llama-3.3-70b-versatile,openai/gpt-oss-20b`.
- `GROQ_VISION_MODELS` (opcional): leitura dos prints do histórico (precisa de modelo com imagem). Por defeito `qwen/qwen3.8-27b` (em preview; os nomes mudam, confirmar em console.groq.com/docs/models).
- A chave só existe na Vercel, nunca no código nem no chat.
