# TradeMind — Starter

Base inicial do TradeMind: React + Vite + TypeScript, Vercel Functions e Supabase (PostgreSQL).

## Executar localmente

Requisitos: Node.js 20+ e npm.

```bash
npm install
npm run dev
```

Para testar também as funções `/api`, executa `npm run dev:vercel`.

Testes dos motores: `npm test`.

## Supabase

1. Cria um projeto Supabase.
2. Executa `supabase/schema.sql` no SQL Editor.
3. Copia `.env.example` para `.env.local` e preenche URL e chave anon.
4. Nunca coloques a chave `service_role` no frontend nem no GitHub.

Esta versão guarda o plano e o diário só no aparelho (localStorage). Autenticação, RLS e histórico serão adicionados numa fase seguinte.

## Vercel

Importa este repositório na Vercel e configura as variáveis de ambiente do `.env.example`. As funções em `api/` ficam disponíveis em `/api/...`.

## Guardrails

As dimensões, pesos e limiares em `shared/checkin.ts` são hipóteses iniciais de produto, não uma escala clínica validada. Bloqueadores de segurança prevalecem sobre os pontos. O TradeMind não é broker, não executa ordens, não fornece sinais e não promete rentabilidade.

## Contas (Supabase Auth)

1. Variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no ambiente da Vercel que serve o site.
2. Supabase → Authentication → Sign In / Providers → Email: ativo, com **Confirm email** ligado.
3. Supabase → Authentication → URL Configuration → Redirect URLs: adicionar o endereço do site seguido de `/**`.
4. Para enviar emails a utilizadores reais, configurar SMTP próprio em Supabase.

5. Correr `supabase/migrations/20261208000000_user_state.sql` no SQL Editor (e `supabase/retention.sql` para a limpeza automática).

Com a tabela criada, o plano e o diário sincronizam entre aparelhos. Sem ela, ficam só no aparelho.
