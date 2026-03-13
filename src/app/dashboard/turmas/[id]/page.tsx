import { notFound } from "next/navigation";

import { BackLink } from "@/components/crud/BackLink";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { requireTecnico } from "@/lib/auth";
import { parseRouteId } from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { updateTurma } from "../actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface EditTurmaPageProps {
  params: Params;
  searchParams: SearchParams;
}

interface TurmaEditRow {
  id_turma: number;
  id_curso: number;
  id_disciplina: number;
  ano: number;
  semestre_letivo: number;
  turno: string | null;
  codigo_turma: string;
  cor_hex: string;
  turma_professor: Array<{ id_prof: number }> | null;
}

function isMissingTurmaColorColumnError(message: string | undefined) {
  return (message ?? "").toLowerCase().includes("cor_hex");
}

async function fetchTurmaWithColor(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  idTurma: number,
) {
  const selectWithColor =
    "id_turma, id_curso, id_disciplina, ano, semestre_letivo, turno, codigo_turma, cor_hex, turma_professor(id_prof)";
  const withColor = await supabase
    .from("turma")
    .select(selectWithColor)
    .eq("id_turma", idTurma)
    .maybeSingle();

  if (!withColor.error) {
    return {
      turma: (withColor.data ?? null) as TurmaEditRow | null,
      warning: null as string | null,
      error: null as string | null,
    };
  }

  if (!isMissingTurmaColorColumnError(withColor.error.message)) {
    return {
      turma: null as TurmaEditRow | null,
      warning: null as string | null,
      error: withColor.error.message,
    };
  }

  const selectFallback =
    "id_turma, id_curso, id_disciplina, ano, semestre_letivo, turno, codigo_turma, turma_professor(id_prof)";
  const fallback = await supabase
    .from("turma")
    .select(selectFallback)
    .eq("id_turma", idTurma)
    .maybeSingle();

  if (fallback.error) {
    return {
      turma: null as TurmaEditRow | null,
      warning: null as string | null,
      error: fallback.error.message,
    };
  }

  const turma = fallback.data
    ? ({
        ...fallback.data,
        cor_hex: "#111111",
      } as TurmaEditRow)
    : null;

  return {
    turma,
    warning:
      "Cor da turma indisponível no schema atual. Aplicando cor padrão até rodar as migrations pendentes.",
    error: null as string | null,
  };
}

export default async function EditTurmaPage({
  params,
  searchParams,
}: EditTurmaPageProps) {
  await requireTecnico();
  const resolvedParams = await params;
  const resolvedSearch = await searchParams;
  const idTurma = parseRouteId(resolvedParams.id);
  const supabase = await createSupabaseServerClient();

  const [
    turmaResponse,
    { data: cursos },
    { data: disciplinas },
    { data: professores },
  ] = await Promise.all([
    fetchTurmaWithColor(supabase, idTurma),
    supabase.from("curso").select("id_curso, nome").order("nome"),
    supabase.from("disciplina").select("id_disciplina, nome").order("nome"),
    supabase.from("professor").select("id_prof, nome").order("nome"),
  ]);
  const turma = turmaResponse.turma;

  if (!turma) {
    notFound();
  }
  const mergedMessage = [resolvedSearch.message, turmaResponse.warning]
    .filter(Boolean)
    .join(" ");
  const mergedError = resolvedSearch.error ?? turmaResponse.error ?? undefined;

  const selectedProfessorId = turma.turma_professor?.[0]?.id_prof
    ? String(turma.turma_professor[0].id_prof)
    : "";
  const selectedCurso = cursos?.find(
    (curso) => curso.id_curso === turma.id_curso,
  );
  const selectedDisciplina = disciplinas?.find(
    (disciplina) => disciplina.id_disciplina === turma.id_disciplina,
  );
  const selectedProfessor = professores?.find(
    (professor) => String(professor.id_prof) === selectedProfessorId,
  );

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <BackLink href="/dashboard/turmas" label="Voltar para turmas" />
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
          Editar turma
        </h1>
      </div>

      <FeedbackBanner
        error={mergedError}
        message={mergedMessage || undefined}
      />

      <Card className="max-w-xl p-5 sm:p-6">
        <ConfirmActionForm
          action={updateTurma}
          confirmTitle="Salvar alterações da turma?"
          confirmDescription="Confirme para atualizar os dados da turma."
          confirmLabel="Salvar"
          cancelLabel="Cancelar"
          className="space-y-3"
        >
          <input type="hidden" name="id_turma" value={turma.id_turma} />
          <div className="space-y-1">
            <FkAutocomplete
              name="curso_search"
              aria-label="Curso"
              defaultValue={
                selectedCurso
                  ? `${selectedCurso.nome} | #${selectedCurso.id_curso}`
                  : ""
              }
              placeholder="Digite o curso (nome ou #ID)"
              options={(cursos ?? []).map(
                (curso) => `${curso.nome} | #${curso.id_curso}`,
              )}
              required
            />
          </div>
          <div className="space-y-1">
            <FkAutocomplete
              name="disciplina_search"
              aria-label="Disciplina"
              defaultValue={
                selectedDisciplina
                  ? `${selectedDisciplina.nome} | #${selectedDisciplina.id_disciplina}`
                  : ""
              }
              placeholder="Digite a disciplina (nome ou #ID)"
              options={(disciplinas ?? []).map(
                (disciplina) =>
                  `${disciplina.nome} | #${disciplina.id_disciplina}`,
              )}
              required
            />
          </div>
          <div className="space-y-1">
            <FkAutocomplete
              name="professor_search"
              aria-label="Professor"
              defaultValue={
                selectedProfessor
                  ? `${selectedProfessor.nome} | #${selectedProfessor.id_prof}`
                  : ""
              }
              placeholder="Digite o professor (opcional)"
              options={(professores ?? []).map(
                (professor) => `${professor.nome} | #${professor.id_prof}`,
              )}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              name="ano"
              aria-label="Ano"
              type="number"
              min={2020}
              defaultValue={turma.ano}
              className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              required
            />
            <select
              name="semestre_letivo"
              aria-label="Semestre letivo"
              className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              defaultValue={turma.semestre_letivo}
              required
            >
              <option value="1">Semestre 1</option>
              <option value="2">Semestre 2</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              name="codigo_turma"
              aria-label="Semestre da turma"
              defaultValue={turma.codigo_turma}
              className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              placeholder="Semestre da turma"
            />
            <input
              name="turno"
              aria-label="Turno"
              defaultValue={turma.turno ?? ""}
              className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              placeholder="Turno"
            />
          </div>
          <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3">
            <label
              htmlFor="turma-cor"
              className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--color-muted)]"
            >
              Cor da turma
            </label>
            <div className="mt-2 flex items-center gap-3">
              <input
                id="turma-cor"
                type="color"
                name="cor_hex"
                defaultValue={turma.cor_hex ?? "#111111"}
                className="h-10 w-14 cursor-pointer rounded-md border border-[color:var(--color-border)] bg-transparent"
              />
              <p className="text-xs text-[color:var(--color-muted)]">
                Essa cor será aplicada automaticamente em todas as aulas da
                turma.
              </p>
            </div>
          </div>
          <Button type="submit" className="w-full">
            <Icons.check aria-hidden="true" className="h-5 w-5" />
            Salvar alterações
          </Button>
        </ConfirmActionForm>
      </Card>
    </div>
  );
}
