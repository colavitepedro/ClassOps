import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { CrudPagination } from "@/components/crud/CrudPagination";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { getDisciplinasList } from "@/lib/crud-list-data";
import { getTotalPages, normalizePage } from "@/lib/pagination";

import { createDisciplina, deleteDisciplina } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  q?: string;
  page?: string;
}>;

interface DisciplinasPageProps {
  searchParams: SearchParams;
}

function buildPageHref(query: string, page: number) {
  const nextQuery = new URLSearchParams();
  if (query) {
    nextQuery.set("q", query);
  }
  if (page > 1) {
    nextQuery.set("page", String(page));
  }
  return nextQuery.size > 0 ? `/dashboard/disciplinas?${nextQuery.toString()}` : "/dashboard/disciplinas";
}

export default async function DisciplinasPage({
  searchParams,
}: DisciplinasPageProps) {
  const params = await searchParams;
  const query = String(params.q ?? "").trim();
  const page = normalizePage(params.page, 1);
  const { rows, totalCount, error } = await getDisciplinasList({
    q: query,
    page: String(page),
  });
  const totalPages = getTotalPages(totalCount, 30);

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Disciplinas"
        description="Gerencie disciplinas usadas nas turmas e no planejamento das aulas."
      />
      <FeedbackBanner error={params.error ?? error ?? undefined} message={params.message} />

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Nova disciplina</h2>
          <form action={createDisciplina} className="mt-4 space-y-3">
            <Input name="nome" placeholder="Nome da disciplina" required />
            <textarea
              name="observacoes"
              className="min-h-24 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              placeholder="Observacoes (opcional)"
            />
            <Button type="submit" className="w-full">
              <Icons.plus aria-hidden="true" className="h-5 w-5" />
              Cadastrar disciplina
            </Button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Disciplinas cadastradas</h2>
            <span className="text-sm text-[color:var(--color-muted)]">{totalCount} registros</span>
          </div>

          <form method="GET" className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input name="q" defaultValue={query} placeholder="Filtrar por nome da disciplina..." className="sm:min-w-[260px]" />
            <Button type="submit" className="w-full sm:w-auto">
              <Icons.filter aria-hidden="true" className="h-5 w-5" />
              Filtrar
            </Button>
            <Link href="/dashboard/disciplinas" className="text-sm text-[color:var(--color-muted)] hover:underline">
              Limpar
            </Link>
          </form>

          {rows.length > 0 ? (
            <>
              <div className="mt-4 space-y-3">
                {rows.map((disciplina) => (
                  <article key={disciplina.id_disciplina} className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4">
                    <p className="text-sm font-semibold text-[color:var(--color-fg)]">{disciplina.nome}</p>
                    <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                      {disciplina.observacoes?.trim().length ? disciplina.observacoes : "Sem observacoes."}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link href={`/dashboard/disciplinas/${disciplina.id_disciplina}`} className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]">
                        <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                        Editar
                      </Link>
                      <ConfirmActionForm
                        action={deleteDisciplina}
                        confirmTitle="Excluir disciplina?"
                        confirmDescription="Confirme para remover a disciplina. A exclusao pode falhar se houver turmas ou matriz vinculadas."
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

              <CrudPagination
                currentPage={page}
                totalPages={totalPages}
                previousHref={buildPageHref(query, page - 1)}
                nextHref={buildPageHref(query, page + 1)}
              />
            </>
          ) : (
            <p className="mt-4 text-sm text-[color:var(--color-muted)]">Nenhuma disciplina cadastrada.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
