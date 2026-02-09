import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { Card } from "@/components/ui/card";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { createTurma, deleteTurma } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface TurmasPageProps {
  searchParams: SearchParams;
}

export default async function TurmasPage({ searchParams }: TurmasPageProps) {
  await requireTecnico();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const [{ data: turmas }, { data: cursos }, { data: disciplinas }, { data: professores }] =
    await Promise.all([
      supabase
        .from("turma")
        .select(
          "id_turma, codigo_turma, ano, semestre_letivo, turno, curso:id_curso(nome), disciplina:id_disciplina(nome), turma_professor(id_prof, papel, professor:id_prof(nome))",
        )
        .order("id_turma", { ascending: false }),
      supabase.from("curso").select("id_curso, nome").order("nome"),
      supabase.from("disciplina").select("id_disciplina, nome").order("nome"),
      supabase.from("professor").select("id_prof, nome").order("nome"),
    ]);

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Turmas"
        description="Cadastre turmas com disciplina, curso e professor responsável."
      />
      <FeedbackBanner error={params.error} message={params.message} />

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Nova turma</h2>
          <form action={createTurma} className="mt-4 space-y-3">
            <select
              name="id_curso"
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              defaultValue=""
              required
            >
              <option value="" disabled>
                Selecione o curso
              </option>
              {cursos?.map((curso) => (
                <option key={curso.id_curso} value={curso.id_curso}>
                  {curso.nome}
                </option>
              ))}
            </select>
            <select
              name="id_disciplina"
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              defaultValue=""
              required
            >
              <option value="" disabled>
                Selecione a disciplina
              </option>
              {disciplinas?.map((disciplina) => (
                <option key={disciplina.id_disciplina} value={disciplina.id_disciplina}>
                  {disciplina.nome}
                </option>
              ))}
            </select>
            <select
              name="id_prof"
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              defaultValue=""
            >
              <option value="">Sem professor definido</option>
              {professores?.map((professor) => (
                <option key={professor.id_prof} value={professor.id_prof}>
                  {professor.nome}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                name="ano"
                type="number"
                min={2020}
                defaultValue={new Date().getFullYear()}
                className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
                required
              />
              <select
                name="semestre_letivo"
                className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
                defaultValue="1"
                required
              >
                <option value="1">Semestre 1</option>
                <option value="2">Semestre 2</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                name="codigo_turma"
                className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
                placeholder="Código da turma"
              />
              <input
                name="turno"
                className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
                placeholder="Turno"
              />
            </div>
            <button className="h-11 w-full rounded-[var(--radius-lg)] bg-[color:var(--color-accent)] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(15,15,15,0.24)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(15,15,15,0.32)] active:translate-y-0">
              Cadastrar turma
            </button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Turmas cadastradas
            </h2>
            <span className="text-sm text-[color:var(--color-muted)]">
              {turmas?.length ?? 0} registros
            </span>
          </div>

          {turmas && turmas.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                    <th className="px-2 py-2 font-medium">Turma</th>
                    <th className="px-2 py-2 font-medium">Curso</th>
                    <th className="px-2 py-2 font-medium">Disciplina</th>
                    <th className="px-2 py-2 font-medium">Professor</th>
                    <th className="px-2 py-2 font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {turmas.map((turma) => {
                    const professor = turma.turma_professor?.[0]?.professor?.nome ?? "-";
                    return (
                      <tr
                        key={turma.id_turma}
                        className="border-b border-[color:var(--color-border)] last:border-b-0"
                      >
                        <td className="px-2 py-3 font-medium">
                          #{turma.id_turma} - {turma.codigo_turma} ({turma.ano}/
                          {turma.semestre_letivo})
                        </td>
                        <td className="px-2 py-3">{turma.curso?.nome ?? "-"}</td>
                        <td className="px-2 py-3">{turma.disciplina?.nome ?? "-"}</td>
                        <td className="px-2 py-3">{professor}</td>
                        <td className="px-2 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/dashboard/turmas/${turma.id_turma}`}
                              className="rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                            >
                              Editar
                            </Link>
                            <form action={deleteTurma}>
                              <input
                                type="hidden"
                                name="id_turma"
                                value={turma.id_turma}
                              />
                              <button className="rounded-full border border-[color:var(--color-danger)]/40 px-3 py-1 text-xs font-medium text-[color:var(--color-danger)]">
                                Excluir
                              </button>
                            </form>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-sm text-[color:var(--color-muted)]">
              Nenhuma turma cadastrada.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
