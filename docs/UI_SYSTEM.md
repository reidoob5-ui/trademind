# Sistema visual do TradeMind

## Objetivo

Definir uma linguagem visual única para a experiência pública e autenticada: moderna, premium, legível e responsiva. Esta camada apresenta as funcionalidades existentes; não altera os critérios de prontidão, cálculos, limites de risco, dados ou integrações.

## Direção visual

- Base escura azul-marinho com profundidade e gradientes discretos.
- Acentos menta/ciano para ações e estados positivos; violeta em detalhes de identidade; âmbar e vermelho reservados a cautela e risco.
- Tipografia DM Sans para leitura e Manrope para títulos e valores.
- Superfícies com contornos subtis, sombras controladas, transparência e hierarquia clara.
- Animações curtas e discretas, respeitando `prefers-reduced-motion`.

## Âmbito

O sistema partilhado em `src/app.css` estiliza a estrutura comum e componentes utilizados em Landing, autenticação, chat/check-in, plano, sessão ao vivo, diário, evolução, importação, SOS, estados de carregamento e navegação. `src/pricing.css` define os cartões e a secção de planos.

## Responsividade e acessibilidade

- Layout fluido com breakpoints para desktop, tablet e telemóveis estreitos.
- Navegação com scroll horizontal em ecrãs pequenos.
- Controlos com foco visível, contraste e estados disabled.
- Tabelas, formulários e cartões adaptam-se à largura disponível.
- Movimento reduzido respeitado pelo CSS.

## Regras para evoluções

1. Novos ecrãs devem reutilizar classes e tokens existentes antes de criar estilos isolados.
2. Estados sem dados, erro, carregamento, sucesso e bloqueio devem manter hierarquia visual consistente.
3. Não esconder avisos de risco, consentimento, limitações ou explicações funcionais para simplificar o visual.
4. Não introduzir dependências de interface sem necessidade e sem validar bundle/build.
5. Mudanças visuais devem ser verificadas em desktop e mobile; a validação automática não substitui inspeção visual real.

## Validação desta entrega

- Alterações concentradas em CSS; nenhum fluxo, regra de trading, API, persistência ou esquema foi alterado.
- A branch deve passar `npm ci`, `npm test`, `npm run test:ui`, `npm run typecheck` e `npm run build` no CI.
- Inspeção manual em dispositivos reais/viewport mobile e desktop ainda necessária no Preview.
