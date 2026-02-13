import Link from "next/link";
import { notFound } from "next/navigation";

import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { requireTecnico } from "@/lib/auth";
import { parseRouteId } from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  buildTurmaBaseLabel,
  buildTurmaLabelMap,
  type TurmaLabelInput,
} from "@/lib/turma-label";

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

export default async function EditAulaPage({ params, searchParams }: EditAulaPageProps) {
  await requireTecnico();
  const resolvedParams = await params;
  const resolvedSearch = await searchParams;
  const idAula = parseRouteId(resolvedParams.id);
  const supabase = await createSupabaseServerClient();

  const [{ data: aula }, { data: turmas }, { data: laboratorios }] = await Promise.all([
    supabase
      .from("aula")
      .select(
        "id_aula, id_turma, id_lab, data_aula, inicio_aula, fim_aula, cor_hex, observacoes",
      )
      .eq("id_aula", idAula)
      .maybeSingle(),
    supabase
      .from("turma")
      .select(
        "id_turma, codigo_turma, ano, semestre_letivo, turno, disciplina:id_disciplina(nome), turma_professor(professor:id_prof(nome))",
      )
      .order("id_turma", { ascending: false }),
    supabase.from("laboratorio").select("id_lab, nome_lab").order("nome_lab"),
  ]);

  if (!aula) {
    notFound();
  }

  const monthKey = resolvedSearch.mes && /^\d{4}-\d{2}$/.test(resolvedSearch.mes) ? resolvedSearch.mes : null;
  const backHref = monthKey ? `/dashboard/aulas?mes=${monthKey}` : `/dashboard/aulas/${idAula}`;
  const turmaLabels = buildTurmaLabelMap((turmas ?? []) as TurmaLabelInput[], {
    includeProfessor: true,
  });
  const selectedTurma = turmas?.find((turma) => turma.id_turma === aula.id_turma);
  const selectedLab = laboratorios?.find((laboratorio) => laboratorio.id_lab === aula.id_lab);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 text-sm text-[color:var(--color-muted)] transition hover:text-[color:var(--color-fg)] hover:underline"
        >
          <Icons.arrowLeft aria-hidden="true" className="h-4 w-4" />
          Voltar
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">Editar aula</h1>
          <Link
            href={`/dashboard/aulas/${idAula}${monthKey ? `?mes=${monthKey}` : ""}`}
            className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-fg)] transition hover:border-[color:var(--color-fg)]"
          >
            <Icons.eye aria-hidden="true" className="h-4 w-4" />
            Ver detalhes
          </Link>
        </div>
      </div>

      <FeedbackBanner error={resolvedSearch.error} message={resolvedSearch.message} />

      <Card className="max-w-xl p-5 sm:p-6">
        <ConfirmActionForm
          action={updateAula}
          confirmTitle="Salvar alterações desta aula?"
          confirmDescription="Confirme para atualizar data/horário, turma, laboratório, cor e observações."
          confirmLabel="Salvar"
          cancelLabel="Revisar"
          className="space-y-3"
        >
          <input type="hidden" name="id_aula" value={aula.id_aula} />
          <div className="space-y-1">
            <FkAutocomplete
              name="turma_search"
              aria-label="Turma"
              defaultValue={
                selectedTurma
                  ? `${turmaLabels.get(selectedTurma.id_turma) ?? buildTurmaBaseLabel(selectedTurma, { includeProfessor: true })} | #${selectedTurma.id_turma}`
                  : ""
              }
              placeholder="Digite a turma (nome ou #ID)"
              options={(turmas ?? []).map(
                (turma) =>
                  `${turmaLabels.get(turma.id_turma) ?? buildTurmaBaseLabel(turma, { includeProfessor: true })} | #${turma.id_turma}`,
              )}
              required
            />
          </div>
          <div className="space-y-1">
            <FkAutocomplete
              name="lab_search"
              aria-label="Laboratório"
              defaultValue={selectedLab ? `${selectedLab.nome_lab} | #${selectedLab.id_lab}` : ""}
              placeholder="Digite o laboratório (nome ou #ID)"
              options={(laboratorios ?? []).map(
                (laboratorio) => `${laboratorio.nome_lab} | #${laboratorio.id_lab}`,
              )}
              required
            />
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

          <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3">
            <label
              htmlFor="cor_hex"
              className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--color-muted)]"
            >
              Cor da aula
            </label>
            <div className="mt-2 flex items-center gap-3">
              <input
                id="cor_hex"
                type="color"
                name="cor_hex"
                defaultValue={aula.cor_hex ?? "#111111"}
                className="h-10 w-14 cursor-pointer rounded-md border border-[color:var(--color-border)] bg-transparent"
              />
              <p className="text-xs text-[color:var(--color-muted)]">Ajuste a cor usada na agenda mensal.</p>
            </div>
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
