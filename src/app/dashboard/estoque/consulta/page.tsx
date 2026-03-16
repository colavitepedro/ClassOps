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
import { getLaboratorioLookupLabelById } from "@/lib/lookups";
import { runSupabaseRpc } from "@/lib/supabase/rpc";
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

type TipoFiltro = "all" | "A" | "B" | "C";
type SaldoFiltro = "all" | "positive" | "zero";
type OrdemFiltro = "nome" | "saldo_desc" | "saldo_asc";

type EstoqueConsultaRow = {
  id_item: number;
  id_tec_criador: number;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: "A" | "B" | "C";
  id_lab: number | null;
  nome_lab: string | null;
  quantidade_atual: number | string;
  total_count: number;
};

const subtleBlueButtonClass =
  "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)] shadow-sm hover:border-[color:var(--tone-info-border)] hover:bg-[color:var(--tone-info-bg)] hover:text-[color:var(--tone-info-fg)] hover:brightness-95 hover:shadow-md";

function formatNumber(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(value);
}

function parseTipo(value: string | undefined): TipoFiltro {
  if (value === "A" || value === "B" || value === "C") {
    return value;
  }
  return "all";
}

function parseSaldo(value: string | undefined): SaldoFiltro {
  if (value === "positive" || value === "1") {
    return "positive";
  }
  if (value === "zero") {
    return "zero";
  }
  return "all";
}

function parseOrdem(value: string | undefined): OrdemFiltro {
  if (value === "saldo_desc" || value === "saldo_asc") {
    return value;
  }
  return "nome";
}

function parsePage(value: string | undefined) {
  const parsed = Number(value ?? "1");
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
      railClassName: "border-l-[color:var(--tone-info-border)]",
    };
  }

  if (tipo === "B") {
    return {
      label: "Reagente",
      className:
        "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
      railClassName: "border-l-[color:var(--tone-warning-border)]",
    };
  }

  return {
    label: "Consumível",
    className:
      "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
    railClassName: "border-l-[color:var(--tone-success-border)]",
  };
}

function pageHref(
  page: number,
  current: {
    termo: string;
    tipo: TipoFiltro;
    idLab: number | null;
    saldo: SaldoFiltro;
    ordem: OrdemFiltro;
    showAll: boolean;
  },
) {
  const params = new URLSearchParams();
  if (current.termo) params.set("q", current.termo);
  if (current.tipo !== "all") params.set("tipo", current.tipo);
  if (current.idLab) params.set("id_lab", String(current.idLab));
  if (current.saldo !== "all") params.set("saldo", current.saldo);
  if (current.ordem !== "nome") params.set("ordem", current.ordem);
  if (current.showAll) params.set("all", "1");
  if (page > 1) params.set("page", String(page));

  return params.size > 0 ? `${listPath}?${params.toString()}` : listPath;
}

export default async function EstoqueConsultaPage({
  searchParams,
}: EstoqueConsultaPageProps) {
  const session = await requireTecnico();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const termo = (params.q ?? "").trim();
  const tipo = parseTipo(params.tipo);
  const idLab = parseIdTokenFromLookup(params.id_lab ?? null);
  const saldo = parseSaldo(params.saldo);
  const ordem = parseOrdem(params.ordem);
  const showAll = parseShowAll(params.all);
  const page = parsePage(params.page);
  const pageSize = 30;
  const shouldShowResults = termo.length > 0 || showAll;

  const queryState = {
    termo,
    tipo,
    idLab,
    saldo,
    ordem,
    showAll,
  };

  const baseParams = new URLSearchParams();
  if (termo) baseParams.set("q", termo);
  if (tipo !== "all") baseParams.set("tipo", tipo);
  if (idLab) baseParams.set("id_lab", String(idLab));
  if (saldo !== "all") baseParams.set("saldo", saldo);
  if (ordem !== "nome") baseParams.set("ordem", ordem);
  if (showAll) baseParams.set("all", "1");
  if (page > 1) baseParams.set("page", String(page));
  const returnTo =
    baseParams.size > 0 ? `${listPath}?${baseParams.toString()}` : listPath;

  const [selectedLabLookup, consultaResult] = await Promise.all([
    idLab ? getLaboratorioLookupLabelById(idLab) : Promise.resolve(null),
    shouldShowResults
      ? runSupabaseRpc<EstoqueConsultaRow>(supabase, "list_estoque_consulta", {
          p_query: termo || null,
          p_tipo: tipo,
          p_lab_id: idLab,
          p_saldo: saldo,
          p_ordem: ordem,
          p_page: page,
          p_page_size: pageSize,
        })
      : Promise.resolve({ data: [] as EstoqueConsultaRow[], error: null }),
  ]);

  const rows = consultaResult.data;
  const totalCount = rows[0]?.total_count ?? 0;
  const totalPages = shouldShowResults
    ? Math.max(1, Math.ceil(totalCount / pageSize))
    : 1;

  if (shouldShowResults && totalCount > 0 && page > totalPages) {
    redirect(pageHref(totalPages, queryState));
  }

  const saldoPagina = rows.reduce(
    (acc, row) => acc + Number(row.quantidade_atual ?? 0),
    0,
  );
  const itensUnicosPagina = new Set(rows.map((row) => row.id_item)).size;
  const labsPagina = new Set(
    rows.map((row) => row.id_lab).filter((value): value is number => Boolean(value)),
  ).size;
  const semSaldoPagina = rows.filter(
    (row) => Number(row.quantidade_atual ?? 0) <= 0,
  ).length;

  const activeFilterLabels: string[] = [];
  if (termo) activeFilterLabels.push(`Busca: ${termo}`);
  if (showAll) activeFilterLabels.push("Consulta completa");
  if (tipo !== "all") activeFilterLabels.push(`Tipo: ${itemTypeTag(tipo).label}`);
  if (idLab) {
    activeFilterLabels.push(
      `Laboratório: ${selectedLabLookup ?? `#${idLab}`}`,
    );
  }
  if (saldo === "positive") activeFilterLabels.push("Somente saldo positivo");
  if (saldo === "zero") activeFilterLabels.push("Somente saldo zero");
  if (ordem === "saldo_desc") activeFilterLabels.push("Maior saldo primeiro");
  if (ordem === "saldo_asc") activeFilterLabels.push("Menor saldo primeiro");

  const showAllParams = new URLSearchParams(baseParams);
  showAllParams.delete("q");
  showAllParams.delete("page");
  showAllParams.set("all", "1");
  const showAllHref =
    showAllParams.size > 0 ? `${listPath}?${showAllParams.toString()}` : listPath;

  const clearHref = idLab ? `${listPath}?id_lab=${idLab}` : listPath;

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Consulta de estoque"
        description="Pesquisa paginada por RPC, com filtros remotos e ações rápidas sobre catálogo e saldo."
        backHref="/dashboard/estoque"
        backLabel="Voltar ao painel de estoque"
      />
      <FeedbackBanner
        error={params.error ?? consultaResult.error ?? undefined}
        message={params.message}
      />

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Consulta operacional
            </h2>
            <p className="mt-1 text-sm text-[color:var(--color-muted)]">
              Esta tela não monta mais o estoque inteiro em memória. A busca, a paginação
              e a ordenação rodam no banco.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-1 text-[11px] font-semibold text-[color:var(--tone-info-fg)]">
              RPC paginada
            </span>
            <span className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-1 text-[11px] font-semibold text-[color:var(--color-muted)]">
              Lookup remoto
            </span>
          </div>
        </div>

        <form
          action={listPath}
          method="get"
          className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-5"
        >
          {showAll ? <input type="hidden" name="all" value="1" /> : null}

          <div className="space-y-2 xl:col-span-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Buscar item
            </label>
            <Input
              name="q"
              defaultValue={termo}
              placeholder="Ex.: luva nitrílica, béquer, ácido acético"
              className="h-11 min-w-0"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Tipo
            </label>
            <select
              name="tipo"
              defaultValue={tipo}
              className="h-11 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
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
              defaultValue={selectedLabLookup ?? ""}
              placeholder="Digite o laboratório"
              lookupEndpoint="/api/lookups/laboratorios"
              className="h-11 min-w-0"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Saldo
            </label>
            <select
              name="saldo"
              defaultValue={saldo}
              className="h-11 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            >
              <option value="all">Todos os saldos</option>
              <option value="positive">Somente saldo positivo</option>
              <option value="zero">Somente saldo zero</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Ordem
            </label>
            <select
              name="ordem"
              defaultValue={ordem}
              className="h-11 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            >
              <option value="nome">Nome do item</option>
              <option value="saldo_desc">Maior saldo</option>
              <option value="saldo_asc">Menor saldo</option>
            </select>
          </div>

          <div className="flex flex-wrap items-end gap-2 md:col-span-2 xl:col-span-5 xl:justify-between">
            <div className="flex flex-wrap gap-2">
              <LinkButton
                href={showAllHref}
                variant="secondary"
                className={subtleBlueButtonClass}
              >
                <Icons.eye aria-hidden="true" className="h-4 w-4" />
                Ver tudo
              </LinkButton>
              <LinkButton href={clearHref} variant="secondary">
                Limpar filtros
              </LinkButton>
            </div>

            <Button
              type="submit"
              variant="secondary"
              className={`w-full md:w-auto md:min-w-[180px] ${subtleBlueButtonClass}`}
            >
              <Icons.search aria-hidden="true" className="h-4 w-4" />
              Consultar estoque
            </Button>
          </div>
        </form>

        {activeFilterLabels.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-[color:var(--color-border)] pt-4">
            {activeFilterLabels.map((label) => (
              <span
                key={label}
                className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-1 text-[11px] text-[color:var(--color-muted)]"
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
            <Card className="p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Registros
              </p>
              <p className="mt-2 text-2xl font-semibold text-[color:var(--color-fg)]">
                {totalCount}
              </p>
              <p className="text-sm text-[color:var(--color-muted)]">Linhas retornadas pela RPC</p>
            </Card>
            <Card className="p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Itens únicos
              </p>
              <p className="mt-2 text-2xl font-semibold text-[color:var(--color-fg)]">
                {itensUnicosPagina}
              </p>
              <p className="text-sm text-[color:var(--color-muted)]">Na página atual</p>
            </Card>
            <Card className="p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Saldo visível
              </p>
              <p className="mt-2 text-2xl font-semibold text-[color:var(--tone-success-fg)]">
                {formatNumber(saldoPagina)}
              </p>
              <p className="text-sm text-[color:var(--color-muted)]">
                {labsPagina} laboratório(s) nesta página
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Sem saldo
              </p>
              <p className="mt-2 text-2xl font-semibold text-[color:var(--tone-danger-fg)]">
                {semSaldoPagina}
              </p>
              <p className="text-sm text-[color:var(--color-muted)]">Itens zerados na página</p>
            </Card>
          </section>

          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                  Resultado da consulta
                </h2>
                <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                  Ações rápidas continuam disponíveis sem abandonar a pesquisa atual.
                </p>
              </div>
              <span className="text-sm text-[color:var(--color-muted)]">
                Página {page} de {totalPages}
              </span>
            </div>

            {rows.length > 0 ? (
              <div className="mt-5 space-y-3">
                {rows.map((row) => {
                  const tipoTag = itemTypeTag(row.tipo_controle);
                  const quantidade = Number(row.quantidade_atual ?? 0);
                  const isEquipamento = row.tipo_controle === "A";
                  const canManageCatalog =
                    session.tecnico.is_admin ||
                    row.id_tec_criador === session.tecnico.id_tec;
                  const detailHref = `/dashboard/estoque/item/${row.id_item}?from=${encodeURIComponent(returnTo)}`;

                  return (
                    <article
                      key={`${row.id_item}-${row.id_lab ?? "sem-lab"}`}
                      className={`rounded-[var(--radius-xl)] border border-[color:var(--color-border)] border-l-4 bg-[color:var(--color-surface)] p-4 ${tipoTag.railClassName}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-[color:var(--color-fg)]">
                              {row.nome_item}
                            </h3>
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tipoTag.className}`}
                            >
                              {tipoTag.label}
                            </span>
                            <span className="inline-flex rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-2 py-0.5 text-xs text-[color:var(--color-muted)]">
                              {row.nome_lab ?? "Sem laboratório"}
                            </span>
                            {quantidade <= 0 ? (
                              <span className="inline-flex rounded-full border border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] px-2 py-0.5 text-xs text-[color:var(--tone-danger-fg)]">
                                Sem saldo
                              </span>
                            ) : null}
                          </div>
                          <p className="text-sm text-[color:var(--color-muted)]">
                            Item #{row.id_item} | Unidade: {row.unidade_medida}
                            {row.id_lab ? ` | Lab #${row.id_lab}` : ""}
                          </p>
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          <Link
                            href={detailHref}
                            className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)] transition hover:border-[color:var(--color-fg)]"
                          >
                            <Icons.eye aria-hidden="true" className="h-4 w-4" />
                            Ver detalhes
                          </Link>
                          <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-right">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
                              Saldo atual
                            </p>
                            <p
                              className={
                                isEquipamento
                                  ? "mt-1 text-sm font-semibold text-[color:var(--tone-info-fg)]"
                                  : quantidade > 0
                                    ? "mt-1 text-xl font-semibold text-[color:var(--tone-success-fg)]"
                                    : "mt-1 text-xl font-semibold text-[color:var(--tone-danger-fg)]"
                              }
                            >
                              {formatNumber(quantidade)}
                            </p>
                            <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                              {isEquipamento
                                ? "Controle patrimonial"
                                : "Quantidade disponível no laboratório"}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-3 xl:grid-cols-[1fr_1fr_auto]">
                        {canManageCatalog ? (
                          <details className="group">
                            <summary className="cursor-pointer rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]">
                              Editar item
                            </summary>
                            <form
                              action={updateItemEstoqueQuick}
                              className="mt-3 space-y-3 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] p-4"
                            >
                              <input type="hidden" name="id_item" value={row.id_item} />
                              <input type="hidden" name="return_to" value={returnTo} />
                              <Input
                                aria-label="Nome do item"
                                name="nome_item"
                                defaultValue={row.nome_item}
                                required
                              />
                              <Input
                                aria-label="Unidade do item"
                                name="unidade_medida"
                                defaultValue={row.unidade_medida}
                                required
                              />
                              <Button
                                type="submit"
                                variant="secondary"
                                className={`w-full ${subtleBlueButtonClass}`}
                              >
                                Salvar item
                              </Button>
                            </form>
                          </details>
                        ) : (
                          <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-4 py-3 text-sm text-[color:var(--tone-info-fg)]">
                            Edição de catálogo disponível apenas para o criador do item ou admin.
                          </div>
                        )}

                        {isEquipamento || !row.id_lab ? (
                          <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-4 py-3 text-sm text-[color:var(--tone-info-fg)]">
                            {!row.id_lab
                              ? "Não há laboratório configurado para este saldo."
                              : "Equipamentos não entram no fluxo de ajuste de estoque."}
                          </div>
                        ) : (
                          <details className="group">
                            <summary className="cursor-pointer rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]">
                              Ajustar saldo
                            </summary>
                            <form
                              action={quickAdjustStock}
                              className="mt-3 space-y-3 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] p-4"
                            >
                              <input type="hidden" name="id_item" value={row.id_item} />
                              <input type="hidden" name="id_lab" value={row.id_lab} />
                              <input type="hidden" name="return_to" value={returnTo} />
                              <div className="grid grid-cols-2 gap-2">
                                <select
                                  name="direcao_ajuste"
                                  defaultValue="+"
                                  className="h-10 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 text-sm"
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
                                  className="h-10"
                                />
                              </div>
                              <Input
                                name="observacao"
                                placeholder="Observação do ajuste"
                              />
                              <Button
                                type="submit"
                                variant="secondary"
                                className={`w-full ${subtleBlueButtonClass}`}
                              >
                                Confirmar ajuste
                              </Button>
                            </form>
                          </details>
                        )}

                        {canManageCatalog ? (
                          <ConfirmActionForm
                            action={deleteItemEstoqueQuick}
                            confirmTitle={`Excluir "${row.nome_item}" do catálogo?`}
                            confirmDescription="Isto remove o item, seus saldos, movimentações e vínculos com aulas. A ação é definitiva."
                            confirmLabel="Excluir definitivamente"
                            cancelLabel="Cancelar"
                            tone="danger"
                          >
                            <input type="hidden" name="id_item" value={row.id_item} />
                            <input type="hidden" name="return_to" value={returnTo} />
                            <button className="rounded-full border border-[color:var(--color-danger)]/40 bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-danger)]">
                              Excluir item
                            </button>
                          </ConfirmActionForm>
                        ) : (
                          <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-sm text-[color:var(--color-muted)]">
                            Exclusão restrita para o criador do item ou admin.
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}

                {totalPages > 1 ? (
                  <nav
                    aria-label="Paginação da consulta"
                    className="flex flex-col gap-2 border-t border-[color:var(--color-border)] pt-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <p className="text-sm text-[color:var(--color-muted)]">
                      Página <strong className="text-[color:var(--color-fg)]">{page}</strong> de{" "}
                      <strong className="text-[color:var(--color-fg)]">{totalPages}</strong>
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      {page > 1 ? (
                        <LinkButton
                          href={pageHref(page - 1, queryState)}
                          variant="secondary"
                          size="sm"
                        >
                          <Icons.arrowLeft aria-hidden="true" className="h-4 w-4" />
                          Anterior
                        </LinkButton>
                      ) : (
                        <Button type="button" variant="secondary" size="sm" disabled>
                          <Icons.arrowLeft aria-hidden="true" className="h-4 w-4" />
                          Anterior
                        </Button>
                      )}

                      {page < totalPages ? (
                        <LinkButton
                          href={pageHref(page + 1, queryState)}
                          variant="secondary"
                          size="sm"
                        >
                          Próxima
                          <Icons.arrowLeft
                            aria-hidden="true"
                            className="h-4 w-4 rotate-180"
                          />
                        </LinkButton>
                      ) : (
                        <Button type="button" variant="secondary" size="sm" disabled>
                          Próxima
                          <Icons.arrowLeft
                            aria-hidden="true"
                            className="h-4 w-4 rotate-180"
                          />
                        </Button>
                      )}
                    </div>
                  </nav>
                ) : null}
              </div>
            ) : (
              <p className="mt-5 text-sm text-[color:var(--color-muted)]">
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
              Digite um nome ou abra a consulta completa
            </h3>
            <p className="text-sm text-[color:var(--color-muted)]">
              Os resultados só aparecem depois da busca ou ao usar o botão “Ver tudo”, para
              evitar carga desnecessária no uso diário.
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}
