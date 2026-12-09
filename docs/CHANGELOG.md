# Histórico de alterações do TradeMind

Este ficheiro regista as alterações funcionais e técnicas publicadas no repositório. Cada atualização deve indicar o que mudou, onde encontrar o código, o efeito para o utilizador, as alterações de dados/infraestrutura e o estado de validação.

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
