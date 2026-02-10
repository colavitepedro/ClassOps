import Link from "next/link";
import { notFound } from "next/navigation";

import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { requireAdmin } from "@/lib/auth";
import { parseRouteId } from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { updateTecnico } from "../actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface EditTecnicoPageProps {
  params: Params;
  searchParams: SearchParams;
}

export default async function EditTecnicoPage({
  params,
  searchParams,
}: EditTecnicoPageProps) {
  const session = await requireAdmin();
  const resolvedParams = await params;
  const resolvedSearch = await searchParams;
  const idTec = parseRouteId(resolvedParams.id);
  const supabase = await createSupabaseServerClient();

  const { data: tecnico } = await supabase
    .from("tecnico")
    .select("id_tec, nome_tec, ativo, is_admin, auth_user_id, tecnico_email(email)")
    .eq("id_tec", idTec)
    .maybeSingle();

  if (!tecnico) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/dashboard/tecnicos"
          className="inline-flex items-center gap-2 text-sm text-[color:var(--color-muted)] transition hover:text-[color:var(--color-fg)] hover:underline"
        >
          <Icons.arrowLeft aria-hidden="true" className="h-4 w-4" />
          Voltar para técnicos
        </Link>
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
          Editar técnico
        </h1>
      </div>

      <FeedbackBanner error={resolvedSearch.error} message={resolvedSearch.message} />

      <Card className="max-w-xl p-5 sm:p-6">
        <ConfirmActionForm
          action={updateTecnico}
          confirmTitle="Salvar alterações do técnico?"
          confirmDescription="Confirme para atualizar nome, status (ativo/inativo) e permissões de administrador."
          confirmLabel="Salvar"
          cancelLabel="Cancelar"
          className="space-y-3"
        >
          <input type="hidden" name="id_tec" value={tecnico.id_tec} />
          <Input
            aria-label="Nome do técnico"
            name="nome_tec"
            defaultValue={tecnico.nome_tec}
            required
          />
          <Input
            defaultValue={tecnico.tecnico_email?.[0]?.email ?? ""}
            disabled
            aria-label="E-mail"
          />
          <label className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-sm">
            <input
              type="checkbox"
              name="ativo"
              defaultChecked={tecnico.ativo}
              disabled={session.tecnico.id_tec === tecnico.id_tec}
              className="accent-[color:var(--color-accent)]"
            />
            Técnico ativo
          </label>
          <label className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-sm">
            <input
              type="checkbox"
              name="is_admin"
              defaultChecked={tecnico.is_admin}
              className="accent-[color:var(--color-accent)]"
            />
            Administrador
          </label>
          {session.tecnico.id_tec === tecnico.id_tec ? (
            <p className="text-xs text-[color:var(--color-muted)]">
              Seu próprio usuário não pode ser desativado por segurança.
            </p>
          ) : null}
          <Button type="submit" className="w-full">
            <Icons.check aria-hidden="true" className="h-5 w-5" />
            Salvar alterações
          </Button>
        </ConfirmActionForm>
      </Card>
    </div>
  );
}
