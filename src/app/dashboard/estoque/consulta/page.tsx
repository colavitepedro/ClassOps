import Link from "next/link";
import { redirect } from "next/navigation";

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
import { parseIdTokenFromLookup } from "@/lib/dashboard";
import { getLaboratorioLookupLabelById } from "@/lib/lookups";
import { getEstoqueConsultaRows } from "@/lib/estoque-data";
import { getTotalPages, normalizePage } from "@/lib/pagination";

import {
  deleteItemEstoqueQuick,
  quickAdjustStock,
  updateItemEstoqueQuick,
} from "./actions";

const listPath = "/dashboard/estoque/consulta";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  q?: string;
  tipo?: string;
  id_lab?: string;
  saldo?: string;
  ordem?: string;
  all?: string;
  page?: string;
}>;

interface EstoqueConsultaPageProps {
  searchParams: SearchParams;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(value);
}

function parseTipo(value: string | undefined) {
  return value === "A" || value === "B" || value === "C" ? value : "all";
}

function parseSaldo(value: string | undefined) {
  if (value === "1" || value === "positive") return "positive";
  if (value === "zero") return "zero";
  return "all";
}

function parseOrdem(value: string | undefined) {
  return value === "saldo_desc" || value === "saldo_asc" ? value : "nome";
}

function parseShowAll(value: string | undefined) {
  return value === "1" || value === "true";
}

function itemTypeTag(tipo: "A" | "B" | "C") {
  if (tipo === "A") {
    return {
      label: "Equipamento",
      className:
        "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]",
      panelClass:
        "border-sky-500/35 bg-gradient-to-br from-sky-500/12 to-[color:var(--color-surface)]",
    };
  }

  if (tipo === "B") {
    return {
      label: "Reagente",
      className:
        "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
      panelClass:
        "border-amber-500/35 bg-gradient-to-br from-amber-500/12 to-[color:var(--color-surface)]",
    };
  }

  return {
    label: "Consumivel",
    className:
      "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
    panelClass:
      "border-emerald-500/35 bg-gradient-to-br from-emerald-500/12 to-[color:var(--color-surface)]",
  };
}

function buildPageHref(params: Record<string, string | null | undefined>, page: number) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  if (page > 1) {
    query.set("page", String(page));
  }
  return query.size > 0 ? `${listPath}?${query.toString()}` : listPath;
}

export default async function EstoqueConsultaPage({
  searchParams,
}: EstoqueConsultaPageProps) {
  const session = await requireTecnico();
  const params = await searchParams;
  const termo = (params.q ?? "").trim();
  const tipo = parseTipo(params.tipo);
  const idLab = parseIdTokenFromLookup(params.id_lab ?? null);
  const saldoFilter = parseSaldo(params.saldo);
  const ordem = parseOrdem(params.ordem);
  const showAll = parseShowAll(params.all);
  const shouldShowResults = termo.length > 0 || showAll;
  const page = normalizePage(params.page, 1);
  const baseParams = {
    q: termo || null,
    tipo: tipo !== "all" ? tipo : null,
    id_lab: params.id_lab ?? null,
    saldo: saldoFilter !== "all" ? saldoFilter : null,
    ordem: ordem !== "nome" ? ordem : null,
    all: showAll ? "1" : null,
  };

  const [selectedLabLabel, results] = await Promise.all([
    idLab ? getLaboratorioLookupLabelById(idLab) : Promise.resolve(null),
    shouldShowResults
      ? getEstoqueConsultaRows({
          q: termo,
          tipo,
          idLab,
          saldo: saldoFilter,
          ordem,
          page: String(page),
        })
      : Promise.resolve({
          rows: [],
          totalCount: 0,
          pageSize: 30,
          error: null,
        }),
  ]);

  const totalPages = getTotalPages(results.totalCount, results.pageSize);
  if (shouldShowResults && page > totalPages && results.totalCount > 0) {
    redirect(buildPageHref(baseParams, totalPages));
  }

  const returnTo = buildPageHref(baseParams, page);
  const selectedLabLookup = selectedLabLabel ?? String(params.id_lab ?? "");
  const activeFilterLabels = [
    termo ? `Busca: ${termo}` : null,
    showAll ? "Mostrando todos" : null,
    tipo !== "all" ? `Tipo: ${itemTypeTag(tipo).label}` : null,
    idLab ? `Laboratorio: ${selectedLabLookup}` : null,
    saldoFilter === "positive" ? "Saldo positivo" : null,
    saldoFilter === "zero" ? "Saldo zero" : null,
    ordem === "saldo_desc" ? "Maior saldo primeiro" : null,
    ordem === "saldo_asc" ? "Menor saldo primeiro" : null,
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Consulta de estoque"
        description="Visualize saldo por item e laboratorio com paginação real no banco."
        backHref="/dashboard/estoque"
        backLabel="Voltar ao painel de estoque"
      />
      <FeedbackBanner error={params.error ?? results.error ?? undefined} message={params.message} />

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Consulta de itens</h2>
            <p className="mt-1 text-sm text-[color:var(--color-muted)]">
              Digite o nome do item para exibir resultados ou use o botao para mostrar tudo.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {shouldShowResults ? (
              <span className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-1 text-xs font-semibold text-[color:var(--color-muted)]">
                {results.totalCount} registro(s)
              </span>
            ) : null}
            <span className="rounded-full border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-1 text-[11px] font-semibold text-[color:var(--tone-info-fg)]">
              Escopo por laboratorio
            </span>
          </div>
        </div>

        <form action={listPath} method="get" className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {showAll ? <input type="hidden" name="all" value="1" /> : null}
          <div className="space-y-2 md:col-span-2 xl:col-span-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Buscar por nome</label>
            <Input name="q" defaultValue={termo} placeholder="Ex.: acido cloridrico, pipeta, luva" className="h-10 min-w-0" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Tipo</label>
            <select name="tipo" defaultValue={tipo} className="h-10 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]">
              <option value="all">Todos os tipos</option>
              <option value="A">Equipamento</option>
              <option value="B">Reagente</option>
              <option value="C">Consumivel</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Laboratorio</label>
            <FkAutocomplete name="id_lab_search" hiddenInputName="id_lab" selectedId={idLab} selectedLabel={selectedLabLookup} placeholder="Nome ou #ID" lookupEndpoint="/api/lookups/laboratorios" minQueryLength={1} className="h-10 min-w-0" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Saldo</label>
            <select name="saldo" defaultValue={saldoFilter} className="h-10 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]">
              <option value="all">Todos os saldos</option>
              <option value="positive">Somente saldo positivo</option>
              <option value="zero">Somente saldo zero</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Ordenacao</label>
            <select name="ordem" defaultValue={ordem} className="h-10 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]">
              <option value="nome">Ordenar por nome</option>
              <option value="saldo_desc">Maior saldo</option>
              <option value="saldo_asc">Menor saldo</option>
            </select>
          </div>
          <div className="flex items-end gap-2 md:col-span-2 xl:col-span-2 xl:justify-end">
            <Button type="submit" variant="secondary" className="h-10 w-full md:w-auto md:min-w-[150px]">
              <Icons.filter aria-hidden="true" className="h-4 w-4" />
              Aplicar filtros
            </Button>
            <Link href={buildPageHref({ ...baseParams, q: null, all: "1" }, 1)} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 text-sm font-medium text-[color:var(--tone-info-fg)] transition hover:brightness-95 md:w-auto">
              <Icons.eye aria-hidden="true" className="h-4 w-4" />
              Mostrar todos
            </Link>
            <Link href={listPath} className="inline-flex h-10 w-full items-center justify-center rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 text-sm font-medium text-[color:var(--color-muted)] transition hover:border-[color:var(--color-fg)] hover:text-[color:var(--color-fg)] md:w-auto">
              Limpar
            </Link>
          </div>
        </form>

        {activeFilterLabels.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-[color:var(--color-border)] pt-3">
            {activeFilterLabels.map((label) => (
              <span key={label} className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-2.5 py-0.5 text-[11px] text-[color:var(--color-muted)]">
                {label}
              </span>
            ))}
          </div>
        ) : null}
      </Card>

      {shouldShowResults ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Registros</p>
              <p className="mt-1 text-xl font-semibold text-[color:var(--color-fg)]">{results.totalCount}</p>
              <p className="text-xs text-[color:var(--color-muted)]">Pagina {page} de {totalPages}</p>
            </Card>
            <Card className="p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Itens unicos</p>
              <p className="mt-1 text-xl font-semibold text-[color:var(--color-fg)]">{new Set(results.rows.map((row) => row.id_item)).size}</p>
              <p className="text-xs text-[color:var(--color-muted)]">Produtos exibidos</p>
            </Card>
            <Card className="p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Saldo da pagina</p>
              <p className="mt-1 text-xl font-semibold text-[color:var(--tone-success-fg)]">{formatNumber(results.rows.reduce((acc, row) => acc + Number(row.quantidade_atual ?? 0), 0))}</p>
              <p className="text-xs text-[color:var(--color-muted)]">{new Set(results.rows.map((row) => row.id_lab).filter(Boolean)).size} laboratorio(s)</p>
            </Card>
            <Card className="p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Saldo zero</p>
              <p className="mt-1 text-xl font-semibold text-[color:var(--tone-danger-fg)]">{results.rows.filter((row) => Number(row.quantidade_atual ?? 0) === 0).length}</p>
              <p className="text-xs text-[color:var(--color-muted)]">Sem produto disponivel</p>
            </Card>
          </section>

          <Card className="p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Resultado da consulta</h2>
              <span className="text-sm text-[color:var(--color-muted)]">
                Mostrando {results.rows.length} de {results.totalCount}
              </span>
            </div>

            {results.rows.length > 0 ? (
              <div className="mt-4 grid gap-3">
                {results.rows.map((row) => {
                  const tipo = itemTypeTag(row.tipo_controle);
                  const quantidade = Number(row.quantidade_atual ?? 0);
                  const labNome = row.nome_lab ?? "Sem laboratorio";
                  const detailHref = `/dashboard/estoque/item/${row.id_item}?from=${encodeURIComponent(returnTo)}`;
                  const canManageCatalog =
                    session.tecnico.is_admin || row.id_tec_criador === session.tecnico.id_tec;

                  return (
                    <article key={`${row.id_item}-${row.id_lab ?? "none"}`} className={`rounded-[var(--radius-xl)] border p-3 shadow-sm ${tipo.panelClass}`}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-base font-semibold text-[color:var(--color-fg)]">{row.nome_item}</p>
                            <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tipo.className}`}>{tipo.label}</span>
                            <span className="inline-flex rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-2 py-0.5 text-xs text-[color:var(--color-muted)]">{labNome}</span>
                            {quantidade === 0 ? <span className="inline-flex rounded-full border border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] px-2 py-0.5 text-xs text-[color:var(--tone-danger-fg)]">Sem produto</span> : null}
                          </div>
                          <p className="mt-1 text-xs text-[color:var(--color-muted)]">Unidade: {row.unidade_medida}</p>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <Link href={detailHref} className="inline-flex items-center gap-1 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1 text-xs font-medium text-[color:var(--color-fg)] transition hover:border-[color:var(--color-fg)]">
                            <Icons.eye aria-hidden="true" className="h-3.5 w-3.5" />
                            Ver informacoes
                          </Link>
                          <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-right">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)]">Saldo</p>
                            <p className={quantidade > 0 ? "text-sm font-semibold text-[color:var(--tone-success-fg)]" : "text-sm font-semibold text-[color:var(--tone-danger-fg)]"}>
                              {formatNumber(quantidade)}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 grid gap-2 lg:grid-cols-[1fr_1fr_auto]">
                        {canManageCatalog ? (
                          <details className="group">
                            <summary className="cursor-pointer rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1 text-xs font-medium text-[color:var(--color-fg)]">Editar rapido</summary>
                            <form action={updateItemEstoqueQuick} className="mt-2 space-y-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3">
                              <input type="hidden" name="id_item" value={row.id_item} />
                              <input type="hidden" name="return_to" value={returnTo} />
                              <Input aria-label="Nome do item" name="nome_item" defaultValue={row.nome_item} required />
                              <Input aria-label="Unidade de medida" name="unidade_medida" defaultValue={row.unidade_medida} required />
                              <Button type="submit" size="sm" variant="secondary" className="w-full">
                                Salvar item
                              </Button>
                            </form>
                          </details>
                        ) : (
                          <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-xs text-[color:var(--tone-info-fg)]">Edicao de catalogo disponivel apenas para criador ou admin.</div>
                        )}

                        {row.tipo_controle === "A" || !row.id_lab ? (
                          <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-xs text-[color:var(--tone-info-fg)]">
                            {row.id_lab ? "Equipamentos tem controle patrimonial e nao permitem ajuste de saldo." : "Selecione um laboratorio para permitir ajuste de saldo."}
                          </div>
                        ) : (
                          <details className="group">
                            <summary className="cursor-pointer rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1 text-xs font-medium text-[color:var(--color-fg)]">Ajustar saldo</summary>
                            <form action={quickAdjustStock} className="mt-2 space-y-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3">
                              <input type="hidden" name="id_item" value={row.id_item} />
                              <input type="hidden" name="id_lab" value={row.id_lab} />
                              <input type="hidden" name="return_to" value={returnTo} />
                              <div className="grid grid-cols-2 gap-2">
                                <select name="direcao_ajuste" defaultValue="+" className="h-9 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 text-xs" required>
                                  <option value="+">Adicionar (+)</option>
                                  <option value="-">Reduzir (-)</option>
                                </select>
                                <Input name="qtd_movimentacao" type="number" min="0.0001" step="0.0001" placeholder="Quantidade" required className="h-9 text-xs" />
                              </div>
                              <Input name="observacao" placeholder="Observacao do ajuste" className="h-9 text-xs" />
                              <Button type="submit" size="sm" variant="secondary" className="w-full">
                                Confirmar ajuste
                              </Button>
                            </form>
                          </details>
                        )}

                        {canManageCatalog ? (
                          <ConfirmActionForm
                            action={deleteItemEstoqueQuick}
                            confirmTitle={`Excluir "${row.nome_item}" do catalogo?`}
                            confirmDescription="Isso remove o item completamente: apaga saldos em todos os laboratorios, movimentacoes e vinculos com aulas."
                            confirmLabel="Excluir definitivamente"
                            cancelLabel="Cancelar"
                            tone="danger"
                          >
                            <input type="hidden" name="id_item" value={row.id_item} />
                            <input type="hidden" name="return_to" value={returnTo} />
                            <button className="rounded-full border border-[color:var(--color-danger)]/40 bg-[color:var(--color-surface)] px-3 py-1 text-xs font-medium text-[color:var(--color-danger)]">Excluir item</button>
                          </ConfirmActionForm>
                        ) : (
                          <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-xs text-[color:var(--color-muted)]">Exclusao restrita para criador ou admin.</div>
                        )}
                      </div>
                    </article>
                  );
                })}

                <CrudPagination
                  currentPage={page}
                  totalPages={totalPages}
                  previousHref={buildPageHref(baseParams, page - 1)}
                  nextHref={buildPageHref(baseParams, page + 1)}
                />
              </div>
            ) : (
              <p className="mt-4 text-sm text-[color:var(--color-muted)]">
                Nenhum registro encontrado para os filtros atuais.
              </p>
            )}
          </Card>
        </>
      ) : (
        <Card className="border-dashed p-8 text-center">
          <div className="mx-auto flex max-w-xl flex-col items-center gap-3">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]">
              <Icons.search aria-hidden="true" className="h-5 w-5" />
            </span>
            <h3 className="text-base font-semibold text-[color:var(--color-fg)]">Digite um nome para iniciar a consulta</h3>
            <p className="text-sm text-[color:var(--color-muted)]">
              A lista de itens aparece apenas apos busca. Se preferir, use o botao de mostrar todos.
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}
