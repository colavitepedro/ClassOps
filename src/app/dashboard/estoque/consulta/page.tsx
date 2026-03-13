import Link from "next/link";
import { redirect } from "next/navigation";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { LinkButton } from "@/components/ui/link-button";
import { requireTecnico } from "@/lib/auth";
import { parseIdTokenFromLookup } from "@/lib/dashboard";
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
  all?: string;
  page?: string;
}>;

interface EstoqueConsultaPageProps {
  searchParams: SearchParams;
}

interface ItemRow {
  id_item: number;
  id_tec_criador: number;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: "A" | "B" | "C";
}

interface LaboratorioRow {
  id_lab: number;
  nome_lab: string;
}

interface StockBalanceRawRow {
  id_item: number;
  quantidade_atual: number | string;
  estoque: {
    id_lab: number;
  } | null;
}

interface StockRow {
  id_item: number;
  quantidade_atual: number;
  estoque: {
    id_lab: number;
    laboratorio: { nome_lab: string } | null;
  } | null;
  item: ItemRow;
}

const subtleBlueButtonClass =
  "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)] shadow-sm hover:border-[color:var(--tone-info-border)] hover:bg-[color:var(--tone-info-bg)] hover:text-[color:var(--tone-info-fg)] hover:brightness-95 hover:shadow-md";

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
  return parseIdTokenFromLookup(value ?? null);
}

function parseSaldo(value: string | undefined) {
  if (value === "1" || value === "positive") {
    return "positive" as const;
  }

  if (value === "zero") {
    return "zero" as const;
  }

  return "all" as const;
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
    label: "Consumível",
    className:
      "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
    panelClass:
      "border-emerald-500/35 bg-gradient-to-br from-emerald-500/12 to-[color:var(--color-surface)]",
  };
}

function toQty(value: number | string | null | undefined) {
  return Number(value ?? 0);
}

export default async function EstoqueConsultaPage({
  searchParams,
}: EstoqueConsultaPageProps) {
  const session = await requireTecnico();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const termo = (params.q ?? "").trim();
  const tipo = parseTipo(params.tipo);
  const idLab = parseIdLab(params.id_lab);
  const saldoFilter = parseSaldo(params.saldo);
  const ordem = parseOrdem(params.ordem);
  const showAll = parseShowAll(params.all);
  const shouldShowResults = termo.length > 0 || showAll;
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
  if (saldoFilter !== "all") {
    baseParams.set("saldo", saldoFilter);
  }
  if (ordem !== "nome") {
    baseParams.set("ordem", ordem);
  }
  if (showAll) {
    baseParams.set("all", "1");
  }

  const returnParams = new URLSearchParams(baseParams);
  if (page > 1) {
    returnParams.set("page", String(page));
  }
  const returnTo =
    returnParams.size > 0 ? `${listPath}?${returnParams.toString()}` : listPath;

  const { data: laboratorios, error: labsError } = await supabase
    .from("laboratorio")
    .select("id_lab, nome_lab")
    .order("nome_lab");

  let itemErrorMessage: string | null = null;
  let items: ItemRow[] = [];

  if (shouldShowResults) {
    let itemRequest = supabase
      .from("item_estoque")
      .select("id_item, id_tec_criador, nome_item, unidade_medida, tipo_controle")
      .order("nome_item", { ascending: true });

    if (termo) {
      itemRequest = itemRequest.ilike("nome_item", `%${termo}%`);
    }

    if (tipo !== "all") {
      itemRequest = itemRequest.eq("tipo_controle", tipo);
    }

    const { data: itemData, error: itemError } = await itemRequest;
    items = ((itemData ?? []) as unknown) as ItemRow[];
    itemErrorMessage = itemError?.message ?? null;
  }

  const labs = (laboratorios ?? []) as LaboratorioRow[];
  const selectedLabLookup = idLab
    ? (() => {
        const lab = labs.find((row) => row.id_lab === idLab);
        return lab ? `${lab.nome_lab} | #${lab.id_lab}` : "";
      })()
    : "";

  let stockBalances: StockBalanceRawRow[] = [];
  let stockErrorMessage: string | null = null;

  if (shouldShowResults && items.length > 0) {
    const itemIds = items.map((item) => item.id_item);
    const stockResponse = await supabase
      .from("estoque_item")
      .select("id_item, quantidade_atual, estoque:id_estoque(id_lab)")
      .in("id_item", itemIds);

    stockBalances = (stockResponse.data ?? []) as StockBalanceRawRow[];
    stockErrorMessage = stockResponse.error?.message ?? null;
  }

  const quantityByItemLab = new Map<string, number>();
  stockBalances.forEach((row) => {
    const labId = row.estoque?.id_lab;
    if (!labId) {
      return;
    }

    const key = `${row.id_item}-${labId}`;
    quantityByItemLab.set(key, toQty(row.quantidade_atual));
  });

  const selectedLabs = idLab
    ? labs.filter((lab) => lab.id_lab === idLab)
    : labs;

  const allRows: StockRow[] = [];

  if (selectedLabs.length > 0) {
    items.forEach((item) => {
      selectedLabs.forEach((lab) => {
        const key = `${item.id_item}-${lab.id_lab}`;
        allRows.push({
          id_item: item.id_item,
          quantidade_atual: quantityByItemLab.get(key) ?? 0,
          estoque: {
            id_lab: lab.id_lab,
            laboratorio: { nome_lab: lab.nome_lab },
          },
          item,
        });
      });
    });
  } else {
    items.forEach((item) => {
      allRows.push({
        id_item: item.id_item,
        quantidade_atual: 0,
        estoque: null,
        item,
      });
    });
  }

  let filteredRows = allRows;

  if (saldoFilter === "positive") {
    filteredRows = filteredRows.filter((row) => row.quantidade_atual > 0);
  } else if (saldoFilter === "zero") {
    filteredRows = filteredRows.filter((row) => row.quantidade_atual === 0);
  }

  filteredRows = [...filteredRows].sort((a, b) => {
    if (ordem === "saldo_desc") {
      if (b.quantidade_atual !== a.quantidade_atual) {
        return b.quantidade_atual - a.quantidade_atual;
      }
    } else if (ordem === "saldo_asc") {
      if (a.quantidade_atual !== b.quantidade_atual) {
        return a.quantidade_atual - b.quantidade_atual;
      }
    }

    const byName = a.item.nome_item.localeCompare(b.item.nome_item, "pt-BR");
    if (byName !== 0) {
      return byName;
    }

    const aLab = a.estoque?.laboratorio?.nome_lab ?? "";
    const bLab = b.estoque?.laboratorio?.nome_lab ?? "";
    return aLab.localeCompare(bLab, "pt-BR");
  });

  const totalCount = shouldShowResults ? filteredRows.length : 0;
  const totalPages = shouldShowResults
    ? Math.max(1, Math.ceil(totalCount / pageSize))
    : 1;

  if (shouldShowResults && page > totalPages && totalCount > 0) {
    const redirectParams = new URLSearchParams(baseParams);
    if (totalPages > 1) {
      redirectParams.set("page", String(totalPages));
    }
    const redirectTo =
      redirectParams.size > 0 ? `${listPath}?${redirectParams.toString()}` : listPath;
    redirect(redirectTo);
  }

  const rows = shouldShowResults ? filteredRows.slice(rangeFrom, rangeTo + 1) : [];

  const queryError =
    params.error ??
    labsError?.message ??
    (shouldShowResults ? itemErrorMessage ?? stockErrorMessage : null);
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
  const saldoZeroNaPagina = rows.filter((row) => row.quantidade_atual === 0).length;

  const activeFilterLabels: string[] = [];
  if (termo) {
    activeFilterLabels.push(`Busca: ${termo}`);
  }
  if (showAll) {
    activeFilterLabels.push("Mostrando todos");
  }
  if (tipo !== "all") {
    activeFilterLabels.push(`Tipo: ${itemTypeTag(tipo).label}`);
  }
  if (idLab) {
    const labName = labs.find((lab) => lab.id_lab === idLab)?.nome_lab;
    activeFilterLabels.push(`Laboratório: ${labName ?? idLab}`);
  }
  if (saldoFilter === "positive") {
    activeFilterLabels.push("Saldo positivo");
  }
  if (saldoFilter === "zero") {
    activeFilterLabels.push("Saldo zero");
  }
  if (ordem === "saldo_desc") {
    activeFilterLabels.push("Maior saldo primeiro");
  }
  if (ordem === "saldo_asc") {
    activeFilterLabels.push("Menor saldo primeiro");
  }

  function pageHref(targetPage: number) {
    const pageParams = new URLSearchParams(baseParams);
    if (targetPage > 1) {
      pageParams.set("page", String(targetPage));
    }
    return pageParams.size > 0 ? `${listPath}?${pageParams.toString()}` : listPath;
  }

  const showAllParams = new URLSearchParams(baseParams);
  showAllParams.delete("q");
  showAllParams.delete("page");
  showAllParams.set("all", "1");
  const showAllHref =
    showAllParams.size > 0 ? `${listPath}?${showAllParams.toString()}` : listPath;

  const hideResultsParams = new URLSearchParams(baseParams);
  hideResultsParams.delete("q");
  hideResultsParams.delete("all");
  hideResultsParams.delete("page");
  const hideResultsHref =
    hideResultsParams.size > 0
      ? `${listPath}?${hideResultsParams.toString()}`
      : listPath;

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Consulta de estoque"
        description="Visualize saldo por item e laboratório, incluindo saldo zero em qualquer categoria."
        backHref="/dashboard/estoque"
        backLabel="Voltar ao painel de estoque"
      />
      <FeedbackBanner error={queryError ?? undefined} message={params.message} />

      <div className="space-y-4">
        <Card className="p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                Consulta de itens
              </h2>
              <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                Digite o nome do item para exibir os resultados ou use o ícone para mostrar todos.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {shouldShowResults ? (
                <span className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-1 text-xs font-semibold text-[color:var(--color-muted)]">
                  {totalCount} registro(s)
                </span>
              ) : null}
              <span className="rounded-full border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-1 text-[11px] font-semibold text-[color:var(--tone-info-fg)]">
                Escopo por laboratório
              </span>
            </div>
          </div>

          <form
            action={listPath}
            method="get"
            className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4"
          >
            {showAll ? <input type="hidden" name="all" value="1" /> : null}
            <div className="space-y-2 md:col-span-2 xl:col-span-2">
              <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Buscar por nome
              </label>
              <Input
                name="q"
                defaultValue={termo}
                placeholder="Ex.: Ácido clorídrico, pipeta, luva"
                className="h-10 min-w-0"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Tipo
              </label>
              <select
                name="tipo"
                defaultValue={tipo}
                className="h-10 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              >
                <option value="all">Todos os tipos</option>
                <option value="A">Equipamento</option>
                <option value="B">Reagente</option>
                <option value="C">Consumível</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Laboratório
              </label>
              <FkAutocomplete
                name="id_lab"
                defaultValue={selectedLabLookup}
                placeholder="Nome ou #ID"
                className="h-10 min-w-0"
                options={labs.map((lab) => lab.nome_lab + " | #" + lab.id_lab)}
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Saldo
              </label>
              <select
                name="saldo"
                defaultValue={saldoFilter}
                className="h-10 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              >
                <option value="all">Todos os saldos</option>
                <option value="positive">Somente saldo positivo</option>
                <option value="zero">Somente saldo zero</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Ordenação
              </label>
              <select
                name="ordem"
                defaultValue={ordem}
                className="h-10 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              >
                <option value="nome">Ordenar por nome</option>
                <option value="saldo_desc">Maior saldo</option>
                <option value="saldo_asc">Menor saldo</option>
              </select>
            </div>

            <div className="flex items-end gap-2 md:col-span-2 xl:col-span-2 xl:justify-end">
              <Button
                type="submit"
                variant="secondary"
                className={"h-10 w-full md:w-auto md:min-w-[150px] " + subtleBlueButtonClass}
              >
                <Icons.filter aria-hidden="true" className="h-4 w-4" />
                Aplicar filtros
              </Button>
              <Link
                href={showAllHref}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 text-sm font-medium text-[color:var(--tone-info-fg)] transition hover:brightness-95 md:w-auto"
              >
                <Icons.eye aria-hidden="true" className="h-4 w-4" />
                Mostrar todos
              </Link>
              <Link
                href={listPath}
                className="inline-flex h-10 w-full items-center justify-center rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 text-sm font-medium text-[color:var(--color-muted)] transition hover:border-[color:var(--color-fg)] hover:text-[color:var(--color-fg)] md:w-auto"
              >
                Limpar
              </Link>
              {shouldShowResults ? (
                <Link
                  href={hideResultsHref}
                  className="inline-flex h-10 w-full items-center justify-center rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 text-sm font-medium text-[color:var(--color-muted)] transition hover:border-[color:var(--color-fg)] hover:text-[color:var(--color-fg)] md:w-auto"
                >
                  Ocultar
                </Link>
              ) : null}
            </div>
          </form>

          {activeFilterLabels.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-[color:var(--color-border)] pt-3">
              {activeFilterLabels.map((label) => (
                <span
                  key={label}
                  className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-2.5 py-0.5 text-[11px] text-[color:var(--color-muted)]"
                >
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
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
                  Registros
                </p>
                <p className="mt-1 text-xl font-semibold text-[color:var(--color-fg)]">
                  {totalCount}
                </p>
                <p className="text-xs text-[color:var(--color-muted)]">
                  Página {page} de {totalPages}
                </p>
              </Card>
              <Card className="p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
                  Itens únicos
                </p>
                <p className="mt-1 text-xl font-semibold text-[color:var(--color-fg)]">
                  {itensUnicosPagina}
                </p>
                <p className="text-xs text-[color:var(--color-muted)]">Produtos exibidos</p>
              </Card>
              <Card className="p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
                  Saldo da página
                </p>
                <p className="mt-1 text-xl font-semibold text-[color:var(--tone-success-fg)]">
                  {formatNumber(saldoPagina)}
                </p>
                <p className="text-xs text-[color:var(--color-muted)]">
                  {labsNaPagina} laboratório(s) | {equipamentosNaPagina} equipamento(s)
                </p>
              </Card>
              <Card className="p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
                  Saldo zero
                </p>
                <p className="mt-1 text-xl font-semibold text-[color:var(--tone-danger-fg)]">
                  {saldoZeroNaPagina}
                </p>
                <p className="text-xs text-[color:var(--color-muted)]">Sem produto disponível</p>
              </Card>
            </section>

            <Card className="p-4 sm:p-5">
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
                  const labNome = row.estoque?.laboratorio?.nome_lab ?? "Sem laboratório";
                  const idLabRow = row.estoque?.id_lab ?? 0;
                  const isEquipamento = tipoControle === "A";
                  const detailHref = `/dashboard/estoque/item/${row.id_item}?from=${encodeURIComponent(returnTo)}`;
                  const canManageCatalog =
                    session.tecnico.is_admin || row.item.id_tec_criador === session.tecnico.id_tec;

                  return (
                    <article
                      key={`${row.id_item}-${idLabRow || "none"}`}
                      className={`rounded-[var(--radius-xl)] border p-3 shadow-sm ${tipo.panelClass}`}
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
                            {quantidade === 0 ? (
                              <span className="inline-flex rounded-full border border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] px-2 py-0.5 text-xs text-[color:var(--tone-danger-fg)]">
                                Sem produto
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                            Unidade: {itemUnidade}
                          </p>
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          <Link
                            href={detailHref}
                            className="inline-flex items-center gap-1 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1 text-xs font-medium text-[color:var(--color-fg)] transition hover:border-[color:var(--color-fg)]"
                          >
                            <Icons.eye aria-hidden="true" className="h-3.5 w-3.5" />
                            Ver informações
                          </Link>
                          <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-right">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)]">
                              Saldo
                            </p>
                            {isEquipamento ? (
                              <p className="text-xs font-semibold text-[color:var(--tone-info-fg)]">
                                {formatNumber(quantidade)} (patrimonial)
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
                      </div>

                      <div className="mt-3 grid gap-2 lg:grid-cols-[1fr_1fr_auto]">
                        {canManageCatalog ? (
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
                              <Button
                                type="submit"
                                size="sm"
                                variant="secondary"
                                className={"w-full " + subtleBlueButtonClass}
                              >
                                Salvar item
                              </Button>
                            </form>
                          </details>
                        ) : (
                          <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-xs text-[color:var(--tone-info-fg)]">
                            Edição de catálogo disponível apenas para criador ou admin.
                          </div>
                        )}

                        {isEquipamento || idLabRow <= 0 ? (
                          <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-xs text-[color:var(--tone-info-fg)]">
                            {idLabRow <= 0
                              ? "Cadastre laboratórios para habilitar ajustes de saldo."
                              : "Equipamentos têm controle patrimonial e não permitem ajuste de saldo."}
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
                              <Button
                                type="submit"
                                size="sm"
                                variant="secondary"
                                className={"w-full " + subtleBlueButtonClass}
                              >
                                Confirmar ajuste
                              </Button>
                            </form>
                          </details>
                        )}

                        {canManageCatalog ? (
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
                        ) : (
                          <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-xs text-[color:var(--color-muted)]">
                            Exclusão restrita para criador ou admin.
                          </div>
                        )}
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
          </>
        ) : (
          <Card className="border-dashed p-8 text-center">
            <div className="mx-auto flex max-w-xl flex-col items-center gap-3">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]">
                <Icons.search aria-hidden="true" className="h-5 w-5" />
              </span>
              <h3 className="text-base font-semibold text-[color:var(--color-fg)]">
                Digite um nome para iniciar a consulta
              </h3>
              <p className="text-sm text-[color:var(--color-muted)]">
                A lista de itens aparece apenas após busca. Se preferir, use o botão com ícone
                de olho para mostrar todo o estoque.
              </p>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

