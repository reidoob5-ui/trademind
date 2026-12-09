# Sistema visual do TradeMind

## Objetivo

Definir uma linguagem visual única para a experiência pública e autenticada: moderna, premium, legível e responsiva. Esta camada apresenta as funcionalidades existentes; não altera os critérios de prontidão, cálculos, limites de risco, dados ou integrações.

## Direção visual

- Base escura azul-marinho com profundidade e gradientes discretos, sem depender de brilho excessivo.
- Acentos menta/ciano para ações e estados positivos; violeta em detalhes de identidade; âmbar e vermelho reservados a cautela e risco.
- Tipografia DM Sans para leitura e Manrope para títulos e valores.
- Superfícies com contornos subtis, sombras controladas, transparência e hierarquia clara.
- Geometria com cantos arredondados consistentes, superfícies em camadas e espaçamento generoso.
- Controlos de voz com ícones vetoriais Lucide, estados legíveis e alvos de toque adequados; sem emojis como ícones funcionais.
- Respostas de escolha única por toque; perguntas de contexto que aceitam várias respostas apresentam seleção múltipla com confirmação explícita.
- O reconhecimento de várias opções numa frase falada seleciona as opções correspondentes sem enviar uma resposta incompleta; o trader confirma antes de avançar.
- O trader pode falar a resposta; em seleção múltipla, a voz pode indicar várias opções antes de confirmar.
- A voz do navegador prefere uma voz portuguesa instalada e usa cadência ligeiramente mais pausada; a qualidade final continua dependente do dispositivo.
- Animações curtas e discretas, respeitando `prefers-reduced-motion`.

## Âmbito

O sistema partilhado em `src/app.css` estiliza a estrutura comum e componentes utilizados em Landing, autenticação, chat/check-in, plano, sessão ao vivo, diário, evolução, importação, SOS, estados de carregamento e navegação. `src/pricing.css` define os cartões e a secção de planos. O chat utiliza ícones Lucide para microfone, envio e reprodução individual de respostas, além do controlo de voz automática.

## Responsividade e acessibilidade

- Layout fluido com breakpoints para desktop, tablet e telemóveis estreitos.
- Navegação com scroll horizontal em ecrãs pequenos.
- Controlos com foco visível, contraste e estados disabled.
- Botões de microfone, áudio e envio com rótulos acessíveis e estados anunciados.
- Tabelas, formulários e cartões adaptam-se à largura disponível.
- Movimento reduzido respeitado pelo CSS.

## Regras para evoluções

1. Novos ecrãs devem reutilizar classes e tokens existentes antes de criar estilos isolados.
2. Estados sem dados, erro, carregamento, sucesso e bloqueio devem manter hierarquia visual consistente.
3. Não esconder avisos de risco, consentimento, limitações ou explicações funcionais para simplificar o visual.
4. Não introduzir dependências de interface sem necessidade e sem validar bundle/build.
5. Mudanças visuais devem ser verificadas em desktop e mobile; a validação automática não substitui inspeção visual real.

## Validação desta entrega

- Alterações de apresentação em `src/app.css` e controlos de voz em `src/screens/Chat.tsx`; nenhuma regra de trading, prontidão, cálculo, API, persistência ou esquema de dados é alterada.
- O workflow `TradeMind CI` passou no head `0fb4e956f12ecac9a34c01c85de2193e33a21c42` (run 43), cobrindo os comandos definidos em `.github/workflows/ci.yml`.
- O check Vercel desse head estava pendente na última consulta; a inspeção manual em viewport mobile e desktop continua necessária no Preview.


## Chat móvel e diagnóstico do companheiro

- A lista de mensagens mantém o scroll dentro do próprio chat; a chegada de uma mensagem nova não deve deslocar a página inteira.
- O painel de conversa usa layout em coluna e limita a altura da lista para preservar o acesso ao campo de escrita em ecrãs estreitos.
- Falhas do serviço IA devem ser diagnosticadas no servidor por código de estado e logs sanitizados; nunca registar tokens, cabeçalhos de autorização ou conteúdo privado da conversa.
- A disponibilidade real do companheiro depende da autenticação, quota, credencial/configuração OIDC do AI Gateway e resposta do modelo. Um fallback manual não deve ser confundido com IA operacional.
