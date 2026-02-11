import Link from "next/link";

import { sendPasswordReset } from "@/app/auth/actions";
import { AuthFeedbackBanner } from "@/components/auth/auth-feedback-banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const dynamic = "force-static";

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-md rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-6 shadow-[var(--shadow-card)] sm:p-8">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.4em] text-[color:var(--color-muted)]">ClassOps</p>
          <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">Recuperar senha</h1>
          <p className="text-sm text-[color:var(--color-muted)]">
            Enviaremos um link para redefinir sua senha.
          </p>
        </div>

        <AuthFeedbackBanner />

        <form action={sendPasswordReset} className="mt-6 space-y-4">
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

          <Button type="submit" size="lg" className="w-full">
            Enviar link
          </Button>
        </form>

        <div className="mt-6 text-sm text-[color:var(--color-muted)]">
          <Link href="/login" className="text-[color:var(--color-fg)] hover:underline">
            Voltar para login
          </Link>
        </div>
      </div>
    </div>
  );
}
