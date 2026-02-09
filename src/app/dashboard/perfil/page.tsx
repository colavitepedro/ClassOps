import { cookies } from "next/headers";

import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";

import { updateProfile } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface PerfilPageProps {
  searchParams: SearchParams;
}

type AppTheme = "dark" | "light";

async function resolveTheme(): Promise<AppTheme> {
  const cookieStore = await cookies();
  const value = cookieStore.get("classops_theme")?.value;
  if (value === "light" || value === "dark") {
    return value;
  }
  return "dark";
}

export default async function PerfilPage({ searchParams }: PerfilPageProps) {
  const session = await requireTecnico();
  const params = await searchParams;
  const theme = await resolveTheme();

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">Perfil</h1>
        <p className="max-w-2xl text-sm text-[color:var(--color-muted)]">
          Atualize seu nome e, se necessário, solicite alteração de e-mail. Alterações de e-mail podem exigir
          confirmação.
        </p>
      </div>

      <FeedbackBanner error={params.error} message={params.message} />

      <Card className="max-w-2xl p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Conta
            </p>
            <p className="mt-2 font-semibold text-[color:var(--color-fg)]">{session.user.email ?? "-"}</p>
            <p className="mt-1 text-xs text-[color:var(--color-muted)]">ID: {session.user.id}</p>
          </div>

          <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Perfil técnico
            </p>
            <p className="mt-2 font-semibold text-[color:var(--color-fg)]">#{session.tecnico.id_tec}</p>
            <p className="mt-1 text-xs text-[color:var(--color-muted)]">
              Status: {session.tecnico.ativo ? "Ativo" : "Inativo"}
            </p>
          </div>
        </div>

        <div className="mt-5">
          <ThemeToggle initialTheme={theme} />
        </div>

        <div className="mt-5 border-t border-[color:var(--color-border)] pt-5">
          <ConfirmActionForm
            action={updateProfile}
            confirmTitle="Salvar alterações do perfil?"
            confirmDescription="Confirme para atualizar seus dados."
            confirmLabel="Salvar"
            cancelLabel="Cancelar"
            className="space-y-3"
          >
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Nome
              </label>
              <Input name="nome_tec" defaultValue={session.tecnico.nome_tec} required />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                E-mail (opcional)
              </label>
              <Input
                name="email"
                type="email"
                defaultValue={session.user.email ?? ""}
                placeholder="novo-email@instituicao.com"
              />
              <p className="text-xs text-[color:var(--color-muted)]">
                Se você alterar o e-mail, o Supabase pode enviar um link de confirmação para concluir a mudança.
              </p>
            </div>

            <Button type="submit" className="w-full sm:w-auto sm:px-8">
              <Icons.check aria-hidden="true" className="h-5 w-5" />
              Salvar alterações
            </Button>
          </ConfirmActionForm>
        </div>
      </Card>
    </div>
  );
}
