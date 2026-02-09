# ClassOps

Plataforma web de gestão acadêmica e operacional para laboratórios e coordenação de aulas.

## Stack

- Next.js (App Router) + TypeScript
- Supabase (Postgres + Auth + RLS)
- Vercel

## Requisitos

- Node.js 20+
- Projeto Supabase ativo

## Variáveis de ambiente

Crie o arquivo `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
SUPABASE_SERVICE_ROLE_KEY=
```

`SUPABASE_SERVICE_ROLE_KEY` é opcional e usada apenas em operações administrativas no servidor.

## Desenvolvimento local

```bash
npm ci
npm run dev
```

## Banco de dados (Supabase)

Migrations principais:

- `supabase/migrations/20260208183500_init_schema.sql`
- `supabase/migrations/20260208214000_tecnico_auth_rls.sql`

Aplicar no projeto vinculado:

```bash
npx supabase link --project-ref <project-ref>
npx supabase db push
```

## Deploy na Vercel

1. Conecte este repositório na Vercel.
2. Configure as variáveis de ambiente do projeto:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_APP_URL` (ex.: `https://classops.seudominio.com`)
- `SUPABASE_SERVICE_ROLE_KEY` (se necessário)
3. Faça o deploy em produção.

`metadataBase` já é resolvida automaticamente por `NEXT_PUBLIC_APP_URL`, `VERCEL_PROJECT_PRODUCTION_URL` ou `VERCEL_URL`.
