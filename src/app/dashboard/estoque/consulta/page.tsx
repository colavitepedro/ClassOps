import Link from "next/link";
import { redirect } from "next/navigation";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { LinkButton } from "@/components/ui/link-button";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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
  page?: string;
}>;

interface EstoqueConsultaPageProps {
  searchParams: SearchParams;
}

interface StockRow {
  id_estoque: number;
  id_item: number;
  quantidade_atual: number;
  estoque: {
    id_lab: number;
    laboratorio: { nome_lab: string } | null;
  } | null;
  item: {
    id_item: number;
    nome_item: string;
    unidade_medida: string;
    tipo_controle: "A" | "B" | "C";
  } | null;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(value);
}

function parseTipo(value: string | undefined) {
  if (value === "A" || value === "B" || value === "C") {
    return value;
  }
  return "all" as const;
}

function parseIdLab(value: string | undefined) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

function parseOrdem(value: string | undefined) {
  if (value === "saldo_desc" || value === "saldo_asc") {
    return value;
  }
  return "nome" as const;
}

function parsePage(value: string | undefined) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 1) {
    return 1;
  }
  return parsed;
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
    label: "Consumível",
    className:
      "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
    panelClass:
      "border-emerald-500/35 bg-gradient-to-br from-emerald-500/12 to-[color:var(--color-surface)]",
  };
}

export default async function EstoqueConsultaPage({
  searchParams,
}: EstoqueConsultaPageProps) {
  await requireTecnico();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const termo = (params.q ?? "").trim();
  const tipo = parseTipo(params.tipo);
  const idLab = parseIdLab(params.id_lab);
  const somenteComSaldo = params.saldo === "1";
  const ordem = parseOrdem(params.ordem);
  const pageSize = 30;
  const page = parsePage(params.page);
  const rangeFrom = (page - 1) * pageSize;
  const rangeTo = rangeFrom + pageSize - 1;

  const baseParams = new URLSearchParams();
  if (termo) {
    baseParams.set("q", termo);
  }
  if (tipo !== "all") {
    baseParams.set("tipo", tipo);
  }
  if (idLab) {
    baseParams.set("id_lab", String(idLab));
  }
  if (somenteComSaldo) {
    baseParams.set("saldo", "1");
  }
  if (ordem !== "nome") {
    baseParams.set("ordem", ordem);
  }

  const returnParams = new URLSearchParams(baseParams);
  if (page > 1) {
    returnParams.set("page", String(page));
  }
  const returnTo =
    returnParams.size > 0 ? `${listPath}?${returnParams.toString()}` : listPath;

  let stockRequest = supabase
    .from("estoque_item")
    .select(
      "id_estoque, id_item, quantidade_atual, estoque:id_estoque(id_lab,laboratorio:id_lab(nome_lab)), item:id_item(id_item,nome_item,unidade_medida,tipo_controle)",
      { count: "exact" },
    );

  if (termo) {
    stockRequest = stockRequest.ilike("item.nome_item", `%${termo}%`);
  }

  if (tipo !== "all") {
    stockRequest = stockRequest.eq("item.tipo_controle", tipo);
  }

  if (idLab) {
    stockRequest = stockRequest.eq("estoque.id_lab", idLab);
  }

  if (somenteComSaldo) {
    stockRequest = stockRequest.gt("quantidade_atual", 0);
  }

  if (ordem === "saldo_desc") {
    stockRequest = stockRequest.order("quantidade_atual", { ascending: false });
  } else if (ordem === "saldo_asc") {
    stockRequest = stockRequest.order("quantidade_atual", { ascending: true });
  } else {
    stockRequest = stockRequest
      .order("nome_item", { ascending: true, foreignTable: "item" })
      .order("id_item", { ascending: true });
  }

  stockRequest = stockRequest.range(rangeFrom, rangeTo);

  const [{ data: laboratorios }, stockResponse] = await Promise.all([
    supabase.from("laboratorio").select("id_lab, nome_lab").order("nome_lab"),
    stockRequest,
  ]);

  const rows = (stockResponse.data ?? []) as StockRow[];
  const queryError = stockResponse.error?.message ?? null;
  const totalCount = stockResponse.count ?? rows.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  if (page > totalPages && totalCount > 0) {
    const redirectParams = new URLSearchParams(baseParams);
    if (totalPages > 1) {
      redirectParams.set("page", String(totalPages));
    }
    const redirectTo =
      redirectParams.size > 0 ? `${listPath}?${redirectParams.toString()}` : listPath;
    redirect(redirectTo);
  }

  const saldoPagina = rows.reduce(
    (acc, row) => acc + Number(row.quantidade_atual ?? 0),
    0,
  );
  const itensUnicosPagina = new Set(rows.map((row) => row.id_item)).size;
  const equipamentosNaPagina = rows.filter(
    (row) => (row.item?.tipo_controle ?? "C") === "A",
  ).length;
  const labsNaPagina = new Set(
    rows.map((row) => row.estoque?.id_lab).filter(Boolean),
  ).size;

  function pageHref(targetPage: number) {
    const pageParams = new URLSearchParams(baseParams);
    if (targetPage > 1) {
      pageParams.set("page", String(targetPage));
    }
    return pageParams.size > 0 ? `${listPath}?${pageParams.toString()}` : listPath;
  }

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Consulta de estoque"
        description="Filtre itens por laboratório, tipo e saldo. Faça edições rápidas e ajustes sem sair da lista."
        backHref="/dashboard/estoque"
        backLabel="Voltar ao painel de estoque"
      />
      <FeedbackBanner error={params.error ?? queryError ?? undefined} message={params.message} />

      <Card className="overflow-hidden p-0">
        <div className="bg-gradient-to-r from-black via-neutral-900 to-neutral-800 px-5 py-4 text-white sm:px-6">
          <h2 className="text-lg font-semibold">Filtros de consulta</h2>
          <p className="mt-1 text-xs text-white/80">
            Equipamentos aparecem no relatório, mas não aceitam movimentação de saldo.
          </p>
        </div>
        <div className="p-5 sm:p-6">
          <form
            action={listPath}
            method="get"
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6"
          >
            <div className="sm:col-span-2 xl:col-span-2">
              <Input name="q" defaultValue={termo} placeholder="Buscar item" />
            </div>

            <select
              name="tipo"
              defaultValue={tipo}
              className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            >
              <option value="all">Todos os tipos</option>
              <option value="A">Equipamento</option>
              <option value="B">Reagente</option>
              <option value="C">Consumível</option>
            </select>

            <select
              name="id_lab"
              defaultValue={idLab ? String(idLab) : ""}
              className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            >
              <option value="">Todos os laboratórios</option>
              {laboratorios?.map((lab) => (
                <option key={lab.id_lab} value={lab.id_lab}>
                  {lab.nome_lab}
                </option>
              ))}
            </select>

            <select
              name="ordem"
              defaultValue={ordem}
              className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            >
              <option value="nome">Ordenar por nome</option>
              <option value="saldo_desc">Maior saldo</option>
              <option value="saldo_asc">Menor saldo</option>
            </select>

            <label className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm">
              <input
                type="checkbox"
                name="saldo"
                value="1"
                defaultChecked={somenteComSaldo}
                className="accent-[color:var(--color-accent)]"
              />
              Apenas com saldo
            </label>

            <Button type="submit" className="w-full sm:w-auto">
              <Icons.filter aria-hidden="true" className="h-5 w-5" />
              Aplicar filtros
            </Button>
          </form>
          <div className="mt-3">
            <Link
              href={listPath}
              className="text-sm text-[color:var(--color-muted)] transition hover:text-[color:var(--color-fg)] hover:underline"
            >
              Limpar filtros
            </Link>
          </div>
        </div>
      </Card>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard
          title="Registros encontrados"
          value={String(totalCount)}
          hint={`Página ${page} de ${totalPages}`}
          emphasis="info"
        />
        <MetricCard
          title="Itens únicos (página)"
          value={String(itensUnicosPagina)}
          hint="Produtos nesta página"
          emphasis="violet"
        />
        <MetricCard
          title="Saldo (página)"
          value={formatNumber(saldoPagina)}
          hint={`${labsNaPagina} laboratório(s) | ${equipamentosNaPagina} equipamento(s)`}
          emphasis="success"
        />
      </section>

      <Card className="p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Resultado da consulta
          </h2>
          <span className="text-sm text-[color:var(--color-muted)]">
            Mostrando {rows.length} de {totalCount}
          </span>
        </div>

        {rows.length > 0 ? (
          <div className="mt-4 grid gap-3">
            {rows.map((row) => {
              const tipoControle = row.item?.tipo_controle ?? "C";
              const tipo = itemTypeTag(tipoControle);
              const quantidade = Number(row.quantidade_atual ?? 0);
              const itemNome = row.item?.nome_item ?? "-";
              const itemUnidade = row.item?.unidade_medida ?? "-";
              const labNome = row.estoque?.laboratorio?.nome_lab ?? "-";
              const idLabRow = row.estoque?.id_lab ?? 0;
              const isEquipamento = tipoControle === "A";

              return (
                <article
                  key={`${row.id_estoque}-${row.id_item}`}
                  className={`rounded-[var(--radius-xl)] border p-4 shadow-sm ${tipo.panelClass}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-semibold text-[color:var(--color-fg)]">
                          {itemNome}
                        </p>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tipo.className}`}
                        >
                          {tipo.label}
                        </span>
                        <span className="inline-flex rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-2 py-0.5 text-xs text-[color:var(--color-muted)]">
                          {labNome}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                        Unidade: {itemUnidade}
                      </p>
                    </div>

                    <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)]">
                        Saldo
                      </p>
                      {isEquipamento ? (
                        <p className="text-xs font-semibold text-[color:var(--tone-info-fg)]">
                          Não movimentável
                        </p>
                      ) : (
                        <p
                          className={
                            quantidade > 0
                              ? "text-sm font-semibold text-[color:var(--tone-success-fg)]"
                              : "text-sm font-semibold text-[color:var(--tone-danger-fg)]"
                          }
                        >
                          {formatNumber(quantidade)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 grid gap-2 lg:grid-cols-[1fr_1fr_auto]">
                    <details className="group">
                      <summary className="cursor-pointer rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1 text-xs font-medium text-[color:var(--color-fg)]">
                        Editar rápido
                      </summary>
                      <form
                        action={updateItemEstoqueQuick}
                        className="mt-2 space-y-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3"
                      >
                        <input type="hidden" name="id_item" value={row.id_item} />
                        <input type="hidden" name="return_to" value={returnTo} />
                        <Input
                          aria-label="Nome do item"
                          name="nome_item"
                          defaultValue={itemNome}
                          required
                        />
                        <Input
                          aria-label="Unidade de medida"
                          name="unidade_medida"
                          defaultValue={itemUnidade}
                          required
                        />
                        <Button type="submit" size="sm" className="w-full">
                          Salvar item
                        </Button>
                      </form>
                    </details>

                    {isEquipamento ? (
                      <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-xs text-[color:var(--tone-info-fg)]">
                        Equipamentos têm controle patrimonial e não permitem ajuste de saldo.
                      </div>
                    ) : (
                      <details className="group">
                        <summary className="cursor-pointer rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1 text-xs font-medium text-[color:var(--color-fg)]">
                          Ajustar saldo
                        </summary>
                        <form
                          action={quickAdjustStock}
                          className="mt-2 space-y-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3"
                        >
                          <input type="hidden" name="id_item" value={row.id_item} />
                          <input type="hidden" name="id_lab" value={idLabRow} />
                          <input type="hidden" name="return_to" value={returnTo} />
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              name="direcao_ajuste"
                              defaultValue="+"
                              className="h-9 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 text-xs"
                              required
                            >
                              <option value="+">Adicionar (+)</option>
                              <option value="-">Reduzir (-)</option>
                            </select>
                            <Input
                              name="qtd_movimentacao"
                              type="number"
                              min="0.0001"
                              step="0.0001"
                              placeholder="Quantidade"
                              required
                              className="h-9 text-xs"
                            />
                          </div>
                          <Input
                            name="observacao"
                            placeholder="Observação do ajuste"
                            className="h-9 text-xs"
                          />
                          <Button type="submit" size="sm" className="w-full">
                            Confirmar ajuste
                          </Button>
                        </form>
                      </details>
                    )}

                    <ConfirmActionForm
                      action={deleteItemEstoqueQuick}
                      confirmTitle={`Excluir "${itemNome}" do catálogo?`}
                      confirmDescription="Isso remove o item completamente: apaga saldos em todos os laboratórios, movimentações e vínculos com aulas. Esta ação não pode ser desfeita."
                      confirmLabel="Excluir definitivamente"
                      cancelLabel="Cancelar"
                      tone="danger"
                    >
                      <input type="hidden" name="id_item" value={row.id_item} />
                      <input type="hidden" name="return_to" value={returnTo} />
                      <button className="rounded-full border border-[color:var(--color-danger)]/40 bg-[color:var(--color-surface)] px-3 py-1 text-xs font-medium text-[color:var(--color-danger)]">
                        Excluir item
                      </button>
                    </ConfirmActionForm>
                  </div>
                </article>
              );
            })}

            {totalPages > 1 ? (
              <nav
                aria-label="Paginação"
                className="mt-2 flex flex-col gap-2 border-t border-[color:var(--color-border)] pt-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="text-sm text-[color:var(--color-muted)]">
                  Página <strong className="text-[color:var(--color-fg)]">{page}</strong> de{" "}
                  <strong className="text-[color:var(--color-fg)]">{totalPages}</strong>
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  {page === 1 ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="w-full sm:w-auto"
                      disabled
                    >
                      <Icons.arrowLeft aria-hidden="true" className="h-4 w-4" />
                      Anterior
                    </Button>
                  ) : (
                    <LinkButton
                      href={pageHref(page - 1)}
                      variant="secondary"
                      size="sm"
                      className="w-full sm:w-auto"
                    >
                      <Icons.arrowLeft aria-hidden="true" className="h-4 w-4" />
                      Anterior
                    </LinkButton>
                  )}

                  {page === totalPages ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="w-full sm:w-auto"
                      disabled
                    >
                      Próxima
                      <Icons.arrowLeft aria-hidden="true" className="h-4 w-4 rotate-180" />
                    </Button>
                  ) : (
                    <LinkButton
                      href={pageHref(page + 1)}
                      variant="secondary"
                      size="sm"
                      className="w-full sm:w-auto"
                    >
                      Próxima
                      <Icons.arrowLeft aria-hidden="true" className="h-4 w-4 rotate-180" />
                    </LinkButton>
                  )}
                </div>
              </nav>
            ) : null}
          </div>
        ) : (
          <p className="mt-4 text-sm text-[color:var(--color-muted)]">
            Nenhum registro encontrado para os filtros atuais.
          </p>
        )}
      </Card>
    </div>
  );
}
