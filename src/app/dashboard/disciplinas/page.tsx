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

import { createDisciplina, deleteDisciplina } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  q?: string;
}>;

interface DisciplinasPageProps {
  searchParams: SearchParams;
}

export default async function DisciplinasPage({
  searchParams,
}: DisciplinasPageProps) {
  await requireTecnico();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const query = String(params.q ?? "").trim();

  let request = supabase.from("disciplina").select("id_disciplina, nome, observacoes").order("nome");
  if (query) {
    request = request.ilike("nome", `%${query}%`);
  }

  const { data: disciplinas } = await request;

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Disciplinas"
        description="Gerencie disciplinas usadas nas turmas e no planejamento das aulas."
      />
      <FeedbackBanner error={params.error} message={params.message} />

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Nova disciplina</h2>
          <form action={createDisciplina} className="mt-4 space-y-3">
            <Input name="nome" placeholder="Nome da disciplina" required />
            <textarea
              name="observacoes"
              className="min-h-24 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              placeholder="Observações (opcional)"
            />
            <Button type="submit" className="w-full">
              <Icons.plus aria-hidden="true" className="h-5 w-5" />
              Cadastrar disciplina
            </Button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Disciplinas cadastradas
            </h2>
            <span className="text-sm text-[color:var(--color-muted)]">
              {disciplinas?.length ?? 0} registros
            </span>
          </div>

          <form method="GET" className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Filtrar por nome da disciplina..."
              className="sm:min-w-[260px]"
            />
            <Button type="submit" className="w-full sm:w-auto">
              <Icons.filter aria-hidden="true" className="h-5 w-5" />
              Filtrar
            </Button>
            <Link
              href="/dashboard/disciplinas"
              className="text-sm text-[color:var(--color-muted)] hover:underline"
            >
              Limpar
            </Link>
          </form>

          {disciplinas && disciplinas.length > 0 ? (
            <>
              <div className="mt-4 space-y-3 md:hidden">
                {disciplinas.map((disciplina) => (
                  <article
                    key={disciplina.id_disciplina}
                    className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
                  >
                    <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                      {disciplina.nome}
                    </p>
                    <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                      {disciplina.observacoes?.trim().length
                        ? disciplina.observacoes
                        : "Sem observações."}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        href={`/dashboard/disciplinas/${disciplina.id_disciplina}`}
                        className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]"
                      >
                        <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                        Editar
                      </Link>
                      <ConfirmActionForm
                        action={deleteDisciplina}
                        confirmTitle="Excluir disciplina?"
                        confirmDescription="Confirme para remover a disciplina. A exclusão pode falhar se houver turmas/matriz vinculadas."
                        confirmLabel="Excluir"
                        cancelLabel="Cancelar"
                        tone="danger"
                      >
                        <input type="hidden" name="id_disciplina" value={disciplina.id_disciplina} />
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
                      <th className="px-2 py-2 font-medium">Disciplina</th>
                      <th className="px-2 py-2 font-medium">Observações</th>
                      <th className="px-2 py-2 font-medium">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {disciplinas.map((disciplina) => (
                      <tr
                        key={disciplina.id_disciplina}
                        className="border-b border-[color:var(--color-border)] last:border-b-0"
                      >
                        <td className="px-2 py-3 font-medium">{disciplina.nome}</td>
                        <td className="max-w-xs truncate px-2 py-3">
                          {disciplina.observacoes ?? "-"}
                        </td>
                        <td className="px-2 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/dashboard/disciplinas/${disciplina.id_disciplina}`}
                              className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                            >
                              <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                              Editar
                            </Link>
                            <ConfirmActionForm
                              action={deleteDisciplina}
                              confirmTitle="Excluir disciplina?"
                              confirmDescription="Confirme para remover a disciplina. A exclusão pode falhar se houver turmas/matriz vinculadas."
                              confirmLabel="Excluir"
                              cancelLabel="Cancelar"
                              tone="danger"
                            >
                              <input type="hidden" name="id_disciplina" value={disciplina.id_disciplina} />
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
              Nenhuma disciplina cadastrada.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
