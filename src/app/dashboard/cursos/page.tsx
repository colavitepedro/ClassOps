import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { CrudPagination } from "@/components/crud/CrudPagination";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { getCursosList } from "@/lib/crud-list-data";
import { getTotalPages, normalizePage } from "@/lib/pagination";

import { createCurso, deleteCurso } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  q?: string;
  page?: string;
}>;

interface CursosPageProps {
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
  return nextQuery.size > 0 ? `/dashboard/cursos?${nextQuery.toString()}` : "/dashboard/cursos";
}

export default async function CursosPage({ searchParams }: CursosPageProps) {
  const params = await searchParams;
  const query = String(params.q ?? "").trim();
  const page = normalizePage(params.page, 1);
  const { rows, totalCount, error } = await getCursosList({
    q: query,
    page: String(page),
  });
  const totalPages = getTotalPages(totalCount, 30);

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Cursos"
        description="Cadastre e mantenha os cursos utilizados nas turmas e na matriz curricular."
      />
      <FeedbackBanner error={params.error ?? error ?? undefined} message={params.message} />

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Novo curso</h2>
          <form action={createCurso} className="mt-4 space-y-3">
            <Input name="nome" placeholder="Nome do curso" required />
            <textarea
              name="observacoes"
              rows={3}
              placeholder="Observacao (opcional)"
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
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Cursos cadastrados</h2>
            <span className="text-sm text-[color:var(--color-muted)]">{totalCount} registros</span>
          </div>

          <form method="GET" className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input name="q" defaultValue={query} placeholder="Filtrar por nome do curso..." className="sm:min-w-[260px]" />
            <Button type="submit" className="w-full sm:w-auto">
              <Icons.filter aria-hidden="true" className="h-5 w-5" />
              Filtrar
            </Button>
            <Link href="/dashboard/cursos" className="text-sm text-[color:var(--color-muted)] hover:underline">
              Limpar
            </Link>
          </form>

          {rows.length > 0 ? (
            <>
              <div className="mt-4 space-y-3">
                {rows.map((curso) => (
                  <article key={curso.id_curso} className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4">
                    <p className="text-sm font-semibold text-[color:var(--color-fg)]">{curso.nome}</p>
                    <p className="mt-1 text-xs text-[color:var(--color-muted)]">Observacao: {curso.observacoes ?? "-"}</p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link href={`/dashboard/cursos/${curso.id_curso}`} className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]">
                        <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                        Editar
                      </Link>
                      <ConfirmActionForm
                        action={deleteCurso}
                        confirmTitle="Excluir curso?"
                        confirmDescription="Confirme para remover o curso. A exclusao pode falhar se houver turmas ou matriz vinculadas."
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

              <CrudPagination
                currentPage={page}
                totalPages={totalPages}
                previousHref={buildPageHref(query, page - 1)}
                nextHref={buildPageHref(query, page + 1)}
              />
            </>
          ) : (
            <p className="mt-4 text-sm text-[color:var(--color-muted)]">Nenhum curso cadastrado.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
