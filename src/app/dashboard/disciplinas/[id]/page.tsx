import Link from "next/link";
import { notFound } from "next/navigation";

import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { parseRouteId } from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { updateDisciplina } from "../actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface EditDisciplinaPageProps {
  params: Params;
  searchParams: SearchParams;
}

export default async function EditDisciplinaPage({
  params,
  searchParams,
}: EditDisciplinaPageProps) {
  await requireTecnico();
  const resolvedParams = await params;
  const resolvedSearch = await searchParams;
  const idDisciplina = parseRouteId(resolvedParams.id);

  const supabase = await createSupabaseServerClient();
  const { data: disciplina } = await supabase
    .from("disciplina")
    .select("id_disciplina, nome, observacoes")
    .eq("id_disciplina", idDisciplina)
    .maybeSingle();

  if (!disciplina) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/dashboard/disciplinas"
          className="inline-flex items-center gap-2 text-sm text-[color:var(--color-muted)] transition hover:text-[color:var(--color-fg)] hover:underline"
        >
          <Icons.arrowLeft aria-hidden="true" className="h-4 w-4" />
          Voltar para disciplinas
        </Link>
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
          Editar disciplina
        </h1>
      </div>

      <FeedbackBanner error={resolvedSearch.error} message={resolvedSearch.message} />

      <Card className="max-w-xl p-5 sm:p-6">
        <ConfirmActionForm
          action={updateDisciplina}
          confirmTitle="Salvar alterações da disciplina?"
          confirmDescription="Confirme para atualizar os dados da disciplina."
          confirmLabel="Salvar"
          cancelLabel="Cancelar"
          className="space-y-3"
        >
          <input
            type="hidden"
            name="id_disciplina"
            value={disciplina.id_disciplina}
          />
          <Input
            aria-label="Nome da disciplina"
            name="nome"
            defaultValue={disciplina.nome}
            required
          />
          <textarea
            aria-label="Observações"
            name="observacoes"
            defaultValue={disciplina.observacoes ?? ""}
            className="min-h-24 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
            placeholder="Observações"
          />
          <Button type="submit" className="w-full">
            <Icons.check aria-hidden="true" className="h-5 w-5" />
            Salvar alterações
          </Button>
        </ConfirmActionForm>
      </Card>
    </div>
  );
}
