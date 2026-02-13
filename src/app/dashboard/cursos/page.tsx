import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { createCurso, deleteCurso } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  q?: string;
}>;

interface CursosPageProps {
  searchParams: SearchParams;
}

type CursoRow = {
  id_curso: number;
  nome: string;
  observacoes?: string | null;
};

export default async function CursosPage({ searchParams }: CursosPageProps) {
  await requireTecnico();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const query = String(params.q ?? "").trim();

  let request = supabase.from("curso").select("*").order("nome");
  if (query) {
    request = request.ilike("nome", `%${query}%`);
  }

  const { data } = await request;
  const cursos = (data ?? []) as CursoRow[];

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Cursos"
        description="Cadastre e mantenha os cursos utilizados nas turmas e na matriz curricular."
      />
      <FeedbackBanner error={params.error} message={params.message} />

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Novo curso
          </h2>
          <form action={createCurso} className="mt-4 space-y-3">
            <Input name="nome" placeholder="Nome do curso" required />
            <textarea
              name="observacoes"
              rows={3}
              placeholder="Observação (opcional)"
              className="w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm text-[color:var(--color-fg)] shadow-sm placeholder:text-[color:var(--color-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
            />
            <Button type="submit" className="w-full">
              <Icons.plus aria-hidden="true" className="h-5 w-5" />
              Cadastrar curso
            </Button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Cursos cadastrados
            </h2>
            <span className="text-sm text-[color:var(--color-muted)]">
               {cursos.length} registros
            </span>
          </div>

          <form method="GET" className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Filtrar por nome do curso..."
              className="sm:min-w-[260px]"
            />
            <Button type="submit" className="w-full sm:w-auto">
              <Icons.filter aria-hidden="true" className="h-5 w-5" />
              Filtrar
            </Button>
            <Link
              href="/dashboard/cursos"
              className="text-sm text-[color:var(--color-muted)] hover:underline"
            >
              Limpar
            </Link>
          </form>

          {cursos.length > 0 ? (
            <>
              <div className="mt-4 space-y-3 md:hidden">
                {cursos.map((curso) => (
                  <article
                    key={curso.id_curso}
                    className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                          {curso.nome}
                        </p>
                        <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                          Observação: {curso.observacoes ?? "-"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        href={`/dashboard/cursos/${curso.id_curso}`}
                        className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]"
                      >
                        <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                        Editar
                      </Link>
                      <ConfirmActionForm
                        action={deleteCurso}
                        confirmTitle="Excluir curso?"
                        confirmDescription="Confirme para remover o curso. A exclusão pode falhar se houver turmas/matriz vinculadas."
                        confirmLabel="Excluir"
                        cancelLabel="Cancelar"
                        tone="danger"
                      >
                        <input type="hidden" name="id_curso" value={curso.id_curso} />
                        <button className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-danger)]/40 bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-danger)]">
                          <Icons.trash aria-hidden="true" className="h-4 w-4" />
                          Excluir
                        </button>
                      </ConfirmActionForm>
                    </div>
                  </article>
                ))}
              </div>

              <div className="mt-4 hidden overflow-x-auto md:block">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                      <th className="px-2 py-2 font-medium">Curso</th>
                      <th className="px-2 py-2 font-medium">Observação</th>
                      <th className="px-2 py-2 font-medium">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cursos.map((curso) => (
                      <tr
                        key={curso.id_curso}
                        className="border-b border-[color:var(--color-border)] last:border-b-0"
                      >
                        <td className="px-2 py-3 font-medium">{curso.nome}</td>
                        <td className="px-2 py-3">{curso.observacoes ?? "-"}</td>
                        <td className="px-2 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/dashboard/cursos/${curso.id_curso}`}
                              className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                            >
                              <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                              Editar
                            </Link>
                            <ConfirmActionForm
                              action={deleteCurso}
                              confirmTitle="Excluir curso?"
                              confirmDescription="Confirme para remover o curso. A exclusão pode falhar se houver turmas/matriz vinculadas."
                              confirmLabel="Excluir"
                              cancelLabel="Cancelar"
                              tone="danger"
                            >
                              <input type="hidden" name="id_curso" value={curso.id_curso} />
                              <button className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-danger)]/40 px-3 py-1 text-xs font-medium text-[color:var(--color-danger)]">
                                <Icons.trash aria-hidden="true" className="h-4 w-4" />
                                Excluir
                              </button>
                            </ConfirmActionForm>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="mt-4 text-sm text-[color:var(--color-muted)]">
              Nenhum curso cadastrado.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}

