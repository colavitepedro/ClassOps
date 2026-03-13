import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { CrudPagination } from "@/components/crud/CrudPagination";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { getLaboratoriosList } from "@/lib/crud-list-data";
import { getTotalPages, normalizePage } from "@/lib/pagination";

import { createLaboratorio, deleteLaboratorio } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  q?: string;
  page?: string;
}>;

interface LaboratoriosPageProps {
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
  return nextQuery.size > 0 ? `/dashboard/laboratorios?${nextQuery.toString()}` : "/dashboard/laboratorios";
}

export default async function LaboratoriosPage({
  searchParams,
}: LaboratoriosPageProps) {
  const session = await requireTecnico();
  const isAdmin = session.tecnico.is_admin;
  const params = await searchParams;
  const query = String(params.q ?? "").trim();
  const page = normalizePage(params.page, 1);
  const { rows, totalCount, error } = await getLaboratoriosList({
    q: query,
    page: String(page),
  });
  const totalPages = getTotalPages(totalCount, 30);

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Laboratorios"
        description="Configure laboratorios e seus tecnicos responsaveis para o planejamento de aulas."
      />
      <FeedbackBanner error={params.error ?? error ?? undefined} message={params.message} />

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Novo laboratorio
          </h2>
          <form action={createLaboratorio} className="mt-4 space-y-3">
            <Input name="nome_lab" placeholder="Nome do laboratorio" required />
            <Input name="local_lab" placeholder="Local (opcional)" />
            <Input name="ramal_lab" placeholder="Ramal (opcional)" />
            {isAdmin ? (
              <div className="space-y-1">
                <FkAutocomplete
                  name="tecnico_search"
                  hiddenInputName="id_tec_responsavel"
                  lookupEndpoint="/api/lookups/tecnicos"
                  placeholder="Digite o tecnico responsavel (opcional)"
                />
              </div>
            ) : (
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Responsavel
                </p>
                <p className="mt-2 font-semibold text-[color:var(--color-fg)]">{session.tecnico.nome_tec}</p>
                <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                  Este laboratorio ficara vinculado ao seu usuario.
                </p>
              </div>
            )}
            <Button type="submit" className="w-full">
              <Icons.plus aria-hidden="true" className="h-5 w-5" />
              Cadastrar laboratorio
            </Button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Laboratorios cadastrados
            </h2>
            <span className="text-sm text-[color:var(--color-muted)]">
              {totalCount} registros
            </span>
          </div>

          <form method="GET" className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              name="q"
              defaultValue={query}
              placeholder="Filtrar por nome, local ou tecnico..."
              className="sm:min-w-[320px]"
            />
            <Button type="submit" className="w-full sm:w-auto">
              <Icons.filter aria-hidden="true" className="h-5 w-5" />
              Filtrar
            </Button>
            <Link
              href="/dashboard/laboratorios"
              className="text-sm text-[color:var(--color-muted)] hover:underline"
            >
              Limpar
            </Link>
          </form>

          {rows.length > 0 ? (
            <>
              <div className="mt-4 space-y-3 md:hidden">
                {rows.map((laboratorio) => (
                  <article
                    key={laboratorio.id_lab}
                    className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
                  >
                    <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                      {laboratorio.nome_lab}
                    </p>
                    <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                      Local: {laboratorio.local_lab ?? laboratorio.ramal_lab ?? "-"}
                    </p>
                    <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                      Tecnico: {laboratorio.tecnico_nome ?? "-"}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        href={`/dashboard/laboratorios/${laboratorio.id_lab}`}
                        className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]"
                      >
                        <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                        Editar
                      </Link>
                      <ConfirmActionForm
                        action={deleteLaboratorio}
                        confirmTitle="Excluir laboratorio?"
                        confirmDescription="Confirme para remover o laboratorio. A exclusao pode falhar se houver aulas/estoque vinculados."
                        confirmLabel="Excluir"
                        cancelLabel="Cancelar"
                        tone="danger"
                      >
                        <input type="hidden" name="id_lab" value={laboratorio.id_lab} />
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
                      <th className="px-2 py-2 font-medium">Laboratorio</th>
                      <th className="px-2 py-2 font-medium">Local</th>
                      <th className="px-2 py-2 font-medium">Tecnico</th>
                      <th className="px-2 py-2 font-medium">Acoes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((laboratorio) => (
                      <tr
                        key={laboratorio.id_lab}
                        className="border-b border-[color:var(--color-border)] last:border-b-0"
                      >
                        <td className="px-2 py-3 font-medium">{laboratorio.nome_lab}</td>
                        <td className="px-2 py-3">
                          {laboratorio.local_lab ?? laboratorio.ramal_lab ?? "-"}
                        </td>
                        <td className="px-2 py-3">{laboratorio.tecnico_nome ?? "-"}</td>
                        <td className="px-2 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/dashboard/laboratorios/${laboratorio.id_lab}`}
                              className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                            >
                              <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                              Editar
                            </Link>
                            <ConfirmActionForm
                              action={deleteLaboratorio}
                              confirmTitle="Excluir laboratorio?"
                              confirmDescription="Confirme para remover o laboratorio. A exclusao pode falhar se houver aulas/estoque vinculados."
                              confirmLabel="Excluir"
                              cancelLabel="Cancelar"
                              tone="danger"
                            >
                              <input type="hidden" name="id_lab" value={laboratorio.id_lab} />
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

              <CrudPagination
                currentPage={page}
                totalPages={totalPages}
                previousHref={buildPageHref(query, page - 1)}
                nextHref={buildPageHref(query, page + 1)}
              />
            </>
          ) : (
            <p className="mt-4 text-sm text-[color:var(--color-muted)]">
              Nenhum laboratorio cadastrado.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
