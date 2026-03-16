import Link from "next/link";
import { notFound } from "next/navigation";

import { BackLink } from "@/components/crud/BackLink";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { getLaboratorioLookupLabelById, getTurmaLookupLabelById } from "@/lib/lookups";
import { requireTecnico } from "@/lib/auth";
import { parseRouteId } from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { updateAula } from "../../actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{
  error?: string;
  message?: string;
  mes?: string;
}>;

interface EditAulaPageProps {
  params: Params;
  searchParams: SearchParams;
}

export default async function EditAulaPage({
  params,
  searchParams,
}: EditAulaPageProps) {
  await requireTecnico();
  const resolvedParams = await params;
  const resolvedSearch = await searchParams;
  const idAula = parseRouteId(resolvedParams.id);
  const supabase = await createSupabaseServerClient();

  const { data: aula } = await supabase
    .from("aula")
    .select("id_aula, id_turma, id_lab, data_aula, inicio_aula, fim_aula, observacoes")
    .eq("id_aula", idAula)
    .maybeSingle();

  if (!aula) {
    notFound();
  }

  const monthKey =
    resolvedSearch.mes && /^\d{4}-\d{2}$/.test(resolvedSearch.mes)
      ? resolvedSearch.mes
      : null;
  const backHref = monthKey
    ? `/dashboard/aulas?mes=${monthKey}`
    : `/dashboard/aulas/${idAula}`;

  const [selectedTurmaLookup, selectedLabLookup] = await Promise.all([
    getTurmaLookupLabelById(aula.id_turma),
    getLaboratorioLookupLabelById(aula.id_lab),
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <BackLink href={backHref} label="Voltar" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
            Editar aula
          </h1>
          <Link
            href={`/dashboard/aulas/${idAula}${monthKey ? `?mes=${monthKey}` : ""}`}
            className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-fg)] transition hover:border-[color:var(--color-fg)]"
          >
            <Icons.eye aria-hidden="true" className="h-4 w-4" />
            Ver detalhes
          </Link>
        </div>
      </div>

      <FeedbackBanner
        error={resolvedSearch.error}
        message={resolvedSearch.message}
      />

      <Card className="max-w-xl p-5 sm:p-6">
        <ConfirmActionForm
          action={updateAula}
          confirmTitle="Salvar alterações desta aula?"
          confirmDescription="Confirme para atualizar data, horário, turma, laboratório e observações."
          confirmLabel="Salvar"
          cancelLabel="Revisar"
          className="space-y-3"
        >
          <input type="hidden" name="id_aula" value={aula.id_aula} />
          <div className="space-y-1">
            <FkAutocomplete
              name="turma_search"
              aria-label="Turma"
              defaultValue={selectedTurmaLookup ?? ""}
              placeholder="Digite a turma (nome ou #ID)"
              lookupEndpoint="/api/lookups/turmas"
              required
            />
            <p className="px-1 text-xs text-[color:var(--color-muted)]">
              A cor da agenda é definida na turma.
            </p>
          </div>
          <div className="space-y-1">
            <FkAutocomplete
              name="lab_search"
              aria-label="Laboratório"
              defaultValue={selectedLabLookup ?? ""}
              placeholder="Digite o laboratório (nome ou #ID)"
              lookupEndpoint="/api/lookups/laboratorios"
              required
            />
            <p className="px-1 text-xs text-[color:var(--color-muted)]">
              Se a aula já tiver histórico sincronizado de estoque, a troca de laboratório será bloqueada.
            </p>
          </div>
          <input
            type="date"
            name="data_aula"
            aria-label="Data"
            defaultValue={aula.data_aula}
            className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="time"
              name="inicio_aula"
              aria-label="Início"
              defaultValue={aula.inicio_aula}
              className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              required
            />
            <input
              type="time"
              name="fim_aula"
              aria-label="Fim"
              defaultValue={aula.fim_aula}
              className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              required
            />
          </div>

          <textarea
            name="observacoes"
            aria-label="Observações da aula"
            defaultValue={aula.observacoes ?? ""}
            className="min-h-24 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
            placeholder="Observações da aula"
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
