import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { CrudPagination } from "@/components/crud/CrudPagination";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { getTecnicosList } from "@/lib/crud-list-data";
import { getTotalPages, normalizePage } from "@/lib/pagination";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  q?: string;
  page?: string;
}>;

interface TecnicosPageProps {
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
  return nextQuery.size > 0 ? `/dashboard/tecnicos?${nextQuery.toString()}` : "/dashboard/tecnicos";
}

export default async function TecnicosPage({ searchParams }: TecnicosPageProps) {
  const params = await searchParams;
  const query = String(params.q ?? "").trim();
  const page = normalizePage(params.page, 1);
  const { rows, totalCount, error } = await getTecnicosList({
    q: query,
    page: String(page),
  });
  const totalPages = getTotalPages(totalCount, 30);

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Tecnicos"
        description="Visualize e gerencie os tecnicos que acessam o sistema."
      />
      <FeedbackBanner error={params.error ?? error ?? undefined} message={params.message} />

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Lista de tecnicos</h2>
          <span className="text-sm text-[color:var(--color-muted)]">{totalCount} registros</span>
        </div>

        <form method="GET" className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            name="q"
            defaultValue={query}
            placeholder="Filtrar por nome, e-mail ou telefone..."
            className="sm:min-w-[320px]"
          />
          <Button type="submit" className="w-full sm:w-auto">
            <Icons.filter aria-hidden="true" className="h-5 w-5" />
            Filtrar
          </Button>
          <Link href="/dashboard/tecnicos" className="text-sm text-[color:var(--color-muted)] hover:underline">
            Limpar
          </Link>
        </form>

        {rows.length > 0 ? (
          <>
            <div className="mt-4 space-y-3 md:hidden">
              {rows.map((tecnico) => (
                <article
                  key={tecnico.id_tec}
                  className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                        {tecnico.nome_tec}
                      </p>
                      <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                        E-mail: {tecnico.email ?? "-"}
                      </p>
                      <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                        Telefone: {tecnico.telefone ?? "-"}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      {tecnico.is_admin ? (
                        <span className="rounded-full border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-2 py-1 text-xs font-medium text-[color:var(--tone-info-fg)]">
                          Admin
                        </span>
                      ) : null}
                      <span
                        className={`rounded-full px-2 py-1 text-xs ${
                          tecnico.ativo
                            ? "bg-[color:var(--color-success)]/15 text-[color:var(--color-success)]"
                            : "bg-[color:var(--color-danger)]/15 text-[color:var(--color-danger)]"
                        }`}
                      >
                        {tecnico.ativo ? "Ativo" : "Inativo"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3">
                    <Link
                      href={`/dashboard/tecnicos/${tecnico.id_tec}`}
                      className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]"
                    >
                      <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                      Editar
                    </Link>
                  </div>
                </article>
              ))}
            </div>

            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                    <th className="px-2 py-2 font-medium">Nome</th>
                    <th className="px-2 py-2 font-medium">Perfil</th>
                    <th className="px-2 py-2 font-medium">E-mail</th>
                    <th className="px-2 py-2 font-medium">Telefone</th>
                    <th className="px-2 py-2 font-medium">Status</th>
                    <th className="px-2 py-2 font-medium">Acoes</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((tecnico) => (
                    <tr
                      key={tecnico.id_tec}
                      className="border-b border-[color:var(--color-border)] last:border-b-0"
                    >
                      <td className="px-2 py-3 font-medium">{tecnico.nome_tec}</td>
                      <td className="px-2 py-3">
                        {tecnico.is_admin ? (
                          <span className="rounded-full border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-2 py-1 text-xs font-medium text-[color:var(--tone-info-fg)]">
                            Admin
                          </span>
                        ) : (
                          <span className="text-xs text-[color:var(--color-muted)]">-</span>
                        )}
                      </td>
                      <td className="px-2 py-3">{tecnico.email ?? "-"}</td>
                      <td className="px-2 py-3">{tecnico.telefone ?? "-"}</td>
                      <td className="px-2 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs ${
                            tecnico.ativo
                              ? "bg-[color:var(--color-success)]/15 text-[color:var(--color-success)]"
                              : "bg-[color:var(--color-danger)]/15 text-[color:var(--color-danger)]"
                          }`}
                        >
                          {tecnico.ativo ? "Ativo" : "Inativo"}
                        </span>
                      </td>
                      <td className="px-2 py-3">
                        <Link
                          href={`/dashboard/tecnicos/${tecnico.id_tec}`}
                          className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                        >
                          <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                          Editar
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <CrudPagination
              currentPage={page}
              totalPages={totalPages}
              previousHref={buildPageHref(query, page - 1)}
              nextHref={buildPageHref(query, page + 1)}
            />
          </>
        ) : (
          <p className="text-sm text-[color:var(--color-muted)]">
            Nenhum tecnico encontrado.
          </p>
        )}
      </Card>
    </div>
  );
}
