import Link from "next/link";

import { signIn } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordField } from "@/components/ui/password-field";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface LoginPageProps {
  searchParams: SearchParams;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-md rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-6 shadow-[var(--shadow-card)] sm:p-8">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.4em] text-[color:var(--color-muted)]">ClassOps</p>
          <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">Entrar na conta</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            Acesse sua área para acompanhar aulas e operações.
          </p>
        </div>

        {params.message ? (
          <div className="mt-5 rounded-[var(--radius-lg)] border border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10 px-4 py-3 text-sm text-[color:var(--color-success)]">
            {params.message}
          </div>
        ) : null}

        {params.error ? (
          <div className="mt-5 rounded-[var(--radius-lg)] border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger)]/10 px-4 py-3 text-sm text-[color:var(--color-danger)]">
            {params.error}
          </div>
        ) : null}

        <form action={signIn} className="mt-6 space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--color-muted)]">
              E-mail
            </label>
            <Input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="usuario@classops.com"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--color-muted)]">
              Senha
            </label>
            <PasswordField
              name="password"
              autoComplete="current-password"
              placeholder="********"
              required
            />
          </div>
          <Button type="submit" size="lg" className="w-full">
            Entrar
          </Button>
        </form>

        <div className="mt-6 flex flex-col gap-3 text-sm text-[color:var(--color-muted)] sm:flex-row sm:items-center sm:justify-between">
          <Link href="/forgot-password" className="hover:underline">
            Esqueci minha senha
          </Link>
          <Link href="/signup" className="text-[color:var(--color-fg)] hover:underline">
            Criar conta
          </Link>
        </div>
      </div>
    </div>
  );
}
