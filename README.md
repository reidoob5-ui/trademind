# TradeMind — Starter

Base inicial do TradeMind: React + Vite + TypeScript, Vercel Functions e Supabase (PostgreSQL).

## Executar localmente

Requisitos: Node.js 20+ e npm.

```bash
npm install
npm run dev
```

Para testar também as funções `/api`, executa `npm run dev:vercel`.

## Supabase

1. Cria um projeto Supabase.
2. Executa `supabase/schema.sql` no SQL Editor.
3. Copia `.env.example` para `.env.local` e preenche URL e chave anon.
4. Nunca coloques a chave `service_role` no frontend nem no GitHub.

Esta versão ainda não persiste avaliações. Autenticação, RLS e histórico serão adicionados numa fase seguinte.

## Vercel

Importa este repositório na Vercel e configura as variáveis de ambiente do `.env.example`. As funções em `api/` ficam disponíveis em `/api/...`.

## Guardrails

As dimensões, pesos e limiares em `shared/scoring.ts` são hipóteses iniciais de produto, não uma escala clínica validada. Bloqueadores de segurança prevalecem sobre a pontuação. O TradeMind não é broker, não executa ordens, não fornece sinais e não promete rentabilidade.
