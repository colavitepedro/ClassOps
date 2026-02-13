import Link from "next/link";

import { signIn } from "@/app/auth/actions";
import { AuthFeedbackBanner } from "@/components/auth/auth-feedback-banner";
import { Button } from "@/components/ui/button";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { LinkButton } from "@/components/ui/link-button";
import { PasswordField } from "@/components/ui/password-field";

export const dynamic = "force-static";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-md rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-6 shadow-[var(--shadow-card)] sm:p-8">
        <div className="mb-6 flex items-center">
          <LinkButton
            href="/"
            variant="secondary"
            size="sm"
            className="group rounded-full border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3.5 text-[11px] font-semibold tracking-[0.08em] text-[color:var(--color-fg)] hover:border-[color:var(--tone-info-border)] hover:bg-[color:var(--tone-info-bg)] hover:text-[color:var(--tone-info-fg)]"
          >
            <Icons.arrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            Voltar para início
          </LinkButton>
        </div>

        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.4em] text-[color:var(--color-muted)]">ClassOps</p>
          <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">Entrar na conta</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            Acesse sua área para acompanhar aulas e operações.
          </p>
        </div>

        <AuthFeedbackBanner />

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
