import Link from "next/link";

import { MetricCard } from "@/components/dashboard/MetricCard";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import {
  formatNumber,
  itemTypeTag,
  type BalanceOrderFilter,
  type BalanceRow,
  type BalanceStockFilter,
  type BalanceTypeFilter,
  type PendingSyncRow,
} from "@/lib/estoque-module";
import { buildStockHref, type StockLabOption, type StockLabValue } from "@/lib/estoque";
import { buildTurmaBaseLabel } from "@/lib/turma-label";

type BalanceFilters = {
  term: string;
  tipo: BalanceTypeFilter;
  saldo: BalanceStockFilter;
  ordem: BalanceOrderFilter;
  page: number;
};

interface StockBalancesPanelProps {
  activeLab: StockLabValue | null;
  selectedLab: StockLabOption | null;
  selectedLabId: number;
  filters: BalanceFilters;
  rows: BalanceRow[];
  totalCount: number;
  totalPages: number;
  visibleTotal: number;
  zeroCount: number;
  currentHref: string;
  buttonClassName: string;
  updateItemEstoqueQuick: (formData: FormData) => void | Promise<void>;
  quickAdjustStock: (formData: FormData) => void | Promise<void>;
  deleteItemEstoqueQuick: (formData: FormData) => void | Promise<void>;
  pendingSyncRows: PendingSyncRow[];
  pendingSyncTotalCount: number;
  quickSyncAulaStock: (formData: FormData) => void | Promise<void>;
}

function detailHref(idItem: number, lab: number, from: string) {
  return `/dashboard/estoque/item/${idItem}?lab=${lab}&from=${encodeURIComponent(from)}`;
}


function pendingAulaHref(idAula: number, monthKey: string | null) {
  return monthKey
    ? `/dashboard/aulas/${idAula}?mes=${monthKey}`
    : `/dashboard/aulas/${idAula}`;
}

function resolvePendingAulaLabel(row: PendingSyncRow) {
  if (row.id_turma && row.codigo_turma) {
    return buildTurmaBaseLabel({
      codigo_turma: row.codigo_turma,
      ano: row.ano,
      semestre_letivo: row.semestre_letivo,
      turno: row.turno,
      disciplina: { nome: row.disciplina_nome },
      turma_professor: null,
    });
  }

  return `Aula #${row.id_aula}`;
}

function pageHref(lab: StockLabValue | null, page: number, filters: BalanceFilters) {
  return buildStockHref({
    tab: "balances",
    lab,
    params: {
      bal_q: filters.term || null,
      bal_tipo: filters.tipo !== "all" ? filters.tipo : null,
      bal_saldo: filters.saldo !== "all" ? filters.saldo : null,
      bal_ordem: filters.ordem !== "nome" ? filters.ordem : null,
      bal_page: page > 1 ? page : null,
    },
  });
}

export function StockBalancesPanel({
  activeLab,
  selectedLab,
  selectedLabId,
  filters,
  rows,
  totalCount,
  totalPages,
  visibleTotal,
  zeroCount,
  currentHref,
  buttonClassName,
  updateItemEstoqueQuick,
  quickAdjustStock,
  deleteItemEstoqueQuick,
  pendingSyncRows,
  pendingSyncTotalCount,
  quickSyncAulaStock,
}: StockBalancesPanelProps) {
  return (
    <section className="space-y-7">
      <Card className="p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Consulta por saldo
          </h2>
          <Link
            href={buildStockHref({
              tab: "balances",
              lab: selectedLabId,
            })}
            className="inline-flex min-h-10 items-center rounded-full border border-[color:var(--color-border)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)] transition hover:text-[color:var(--color-fg)]"
          >
            Limpar filtros
          </Link>
        </div>

        <form
          action="/dashboard/estoque"
          method="get"
          className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-4"
        >
          <input type="hidden" name="tab" value="balances" />
          <input type="hidden" name="lab" value={selectedLabId} />

          <div className="space-y-2 xl:col-span-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Buscar item
            </label>
            <Input
              name="bal_q"
              defaultValue={filters.term}
              placeholder="Ex.: luva nitrílica, béquer, ácido acético"
              className="h-11 min-w-0"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Tipo
            </label>
            <select
              name="bal_tipo"
              defaultValue={filters.tipo}
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            >
              <option value="all">Todos os tipos</option>
              <option value="A">Equipamento</option>
              <option value="B">Reagente</option>
              <option value="C">Consumível</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Situação do saldo
            </label>
            <select
              name="bal_saldo"
              defaultValue={filters.saldo}
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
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
              name="bal_ordem"
              defaultValue={filters.ordem}
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            >
              <option value="nome">Nome do item</option>
              <option value="saldo_desc">Maior saldo</option>
              <option value="saldo_asc">Menor saldo</option>
            </select>
          </div>

          <div className="flex items-end md:col-span-2 xl:col-span-4 xl:justify-end">
            <Button
              type="submit"
              variant="secondary"
              className={`h-11 w-full md:w-auto md:min-w-[180px] ${buttonClassName}`}
            >
              <Icons.search className="h-4 w-4" aria-hidden="true" />
              Consultar estoque
            </Button>
          </div>
        </form>
      </Card>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Registros retornados"
          value={String(totalCount)}
          hint="Linhas filtradas pela RPC"
          emphasis="violet"
        />
        <MetricCard
          title="Saldo visível na página"
          value={formatNumber(visibleTotal)}
          hint="Soma dos itens desta página"
          emphasis="success"
        />
        <MetricCard
          title="Itens zerados na página"
          value={String(zeroCount)}
          hint="Ajuda a priorizar reposição"
          emphasis="danger"
        />
        <MetricCard
          title="Laboratório ativo"
          value={selectedLab?.nome_lab ?? "-"}
          hint="Sem mistura entre estoques"
          emphasis="info"
        />
      </section>


      <Card className="p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Sincronizações pendentes de aulas
          </h2>
          <span className="text-sm text-[color:var(--color-muted)]">
            {pendingSyncTotalCount} item(ns) aguardando baixa
          </span>
        </div>

        {pendingSyncRows.length > 0 ? (
          <div className="mt-6 space-y-4">
            {pendingSyncRows.map((row) => {
              const qtdPendente = Number(row.qtd_pendente ?? 0);
              const monthKey = row.data_aula ? row.data_aula.slice(0, 7) : null;
              const aulaHref = pendingAulaHref(row.id_aula, monthKey);

              return (
                <article
                  key={`${row.id_aula}-${row.nome_item}`}
                  className="rounded-[var(--radius-xl)] border border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)]/30 p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                        {row.nome_item}
                      </p>
                      <p className="text-sm text-[color:var(--color-muted)]">
                        {row.nome_lab} · {resolvePendingAulaLabel(row)}
                      </p>
                    </div>
                    <span className="inline-flex rounded-full border border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] px-3 py-1 text-xs font-semibold text-[color:var(--tone-warning-fg)]">
                      Em espera
                    </span>
                  </div>

                  <div className="mt-4 grid gap-2 text-sm text-[color:var(--color-fg)] sm:grid-cols-2">
                    <p>
                      Quantidade pendente: <strong>{formatNumber(Math.abs(qtdPendente))}</strong> {row.unidade_medida}
                    </p>
                    <p>
                      Aula: <strong>{row.data_aula ? `${new Intl.DateTimeFormat("pt-BR").format(new Date(`${row.data_aula}T00:00:00`))} ${row.inicio_aula.slice(0, 5)}` : `#${row.id_aula}`}</strong>
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <form action={quickSyncAulaStock}>
                      <input type="hidden" name="id_aula" value={row.id_aula} />
                      <input type="hidden" name="return_to" value={currentHref} />
                      <Button type="submit" variant="secondary" className={buttonClassName}>
                        <Icons.check className="h-4 w-4" aria-hidden="true" />
                        Sincronizar rápido
                      </Button>
                    </form>

                    <Link
                      href={aulaHref}
                      className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)] transition hover:bg-[color:var(--color-surface-muted)]"
                    >
                      <Icons.eye className="h-4 w-4" aria-hidden="true" />
                      Ir para aula
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 text-sm text-[color:var(--color-muted)]">
            Não há sincronizações pendentes no laboratório atual.
          </p>
        )}
      </Card>

      <Card className="p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Resultado da consulta
          </h2>
          <span className="text-sm text-[color:var(--color-muted)]">
            Página {filters.page} de {totalPages}
          </span>
        </div>

        {rows.length > 0 ? (
          <div className="mt-6 space-y-4">
            {rows.map((row) => {
              const tipo = itemTypeTag(row.tipo_controle);
              const quantidade = Number(row.quantidade_atual ?? 0);
              const canManageCatalog = true;

              return (
                <article
                  key={`${row.id_item}-${row.id_lab ?? "sem-lab"}`}
                  className="rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-5">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-[color:var(--color-fg)]">
                          {row.nome_item}
                        </h3>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tipo.className}`}
                        >
                          {tipo.label}
                        </span>
                        {quantidade <= 0 ? (
                          <span className="inline-flex rounded-full border border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] px-2 py-0.5 text-xs text-[color:var(--tone-danger-fg)]">
                            Sem saldo
                          </span>
                        ) : null}
                      </div>
                      <p className="text-sm text-[color:var(--color-muted)]">
                        {row.nome_lab ?? selectedLab?.nome_lab ?? "-"} · Unidade {row.unidade_medida}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-3">
                      {row.id_lab ? (
                        <Link
                          href={detailHref(row.id_item, row.id_lab, currentHref)}
                          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[color:var(--color-border)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)] transition hover:bg-[color:var(--color-surface-muted)]"
                        >
                          <Icons.eye className="h-4 w-4" aria-hidden="true" />
                          Detalhes
                        </Link>
                      ) : null}
                      <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-right">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
                          Saldo atual
                        </p>
                        <p
                          className={
                            row.tipo_controle === "A"
                              ? "mt-1 text-sm font-semibold text-[color:var(--tone-info-fg)]"
                              : quantidade > 0
                                ? "mt-1 text-xl font-semibold text-[color:var(--tone-success-fg)]"
                                : "mt-1 text-xl font-semibold text-[color:var(--tone-danger-fg)]"
                          }
                        >
                          {formatNumber(quantidade)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-4 xl:grid-cols-[1fr_1fr_auto]">
                    {canManageCatalog ? (
                      <details className="group">
                        <summary className="cursor-pointer rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]">
                          Editar item
                        </summary>
                        <form
                          action={updateItemEstoqueQuick}
                          className="mt-3.5 space-y-3.5 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] p-4"
                        >
                          <input type="hidden" name="id_item" value={row.id_item} />
                          <input type="hidden" name="id_lab" value={row.id_lab ?? selectedLabId} />
                          <input type="hidden" name="return_to" value={currentHref} />
                          <Input
                            name="nome_item"
                            defaultValue={row.nome_item}
                            required
                          />
                          <Input
                            name="unidade_medida"
                            defaultValue={row.unidade_medida}
                            required
                          />
                          <Button
                            type="submit"
                            variant="secondary"
                            className={`h-11 w-full ${buttonClassName}`}
                          >
                            Salvar item
                          </Button>
                        </form>
                      </details>
                    ) : (
                      <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-4 py-3 text-sm text-[color:var(--tone-info-fg)]">
                        Edição de catálogo disponível apenas para o criador do item ou administrador.
                      </div>
                    )}

                    {row.tipo_controle === "A" || !row.id_lab ? (
                      <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-4 py-3 text-sm text-[color:var(--tone-info-fg)]">
                        {row.id_lab
                          ? "Equipamentos não participam do fluxo de ajuste de saldo."
                          : "Não há laboratório configurado para este registro."}
                      </div>
                    ) : (
                      <details className="group">
                        <summary className="cursor-pointer rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]">
                          Ajustar saldo
                        </summary>
                        <form
                          action={quickAdjustStock}
                          className="mt-3.5 space-y-3.5 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] p-4"
                        >
                          <input type="hidden" name="id_item" value={row.id_item} />
                          <input type="hidden" name="id_lab" value={row.id_lab} />
                          <input type="hidden" name="return_to" value={currentHref} />
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
                            className={`h-11 w-full ${buttonClassName}`}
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
                        <input type="hidden" name="id_lab" value={row.id_lab ?? selectedLabId} />
                        <input type="hidden" name="return_to" value={currentHref} />
                        <button className="min-h-10 rounded-full border border-[color:var(--color-danger)]/40 bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-danger)]">
                          Excluir item
                        </button>
                      </ConfirmActionForm>
                    ) : (
                      <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-sm text-[color:var(--color-muted)]">
                        Exclusão restrita para o criador do item ou administrador.
                      </div>
                    )}
                  </div>
                </article>
              );
            })}

            {totalPages > 1 ? (
              <nav
                aria-label="Paginação da consulta de estoque"
                className="flex flex-col gap-3 border-t border-[color:var(--color-border)] pt-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="text-sm text-[color:var(--color-muted)]">
                  Página{" "}
                  <strong className="text-[color:var(--color-fg)]">
                    {filters.page}
                  </strong>{" "}
                  de{" "}
                  <strong className="text-[color:var(--color-fg)]">
                    {totalPages}
                  </strong>
                </p>
                <div className="flex gap-2">
                  <Link
                    href={pageHref(activeLab, Math.max(1, filters.page - 1), filters)}
                    className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] ${
                      filters.page === 1
                        ? "pointer-events-none border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-muted)] opacity-60"
                        : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)]"
                    }`}
                  >
                    <Icons.arrowLeft className="h-4 w-4" aria-hidden="true" />
                    Anterior
                  </Link>
                  <Link
                    href={pageHref(
                      activeLab,
                      Math.min(totalPages, filters.page + 1),
                      filters,
                    )}
                    className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] ${
                      filters.page === totalPages
                        ? "pointer-events-none border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-muted)] opacity-60"
                        : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)]"
                    }`}
                  >
                    Próxima
                    <Icons.arrowLeft
                      className="h-4 w-4 rotate-180"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </nav>
            ) : null}
          </div>
        ) : (
          <p className="mt-4 text-sm text-[color:var(--color-muted)]">
            Nenhum item encontrado para os filtros e o laboratório atuais.
          </p>
        )}
      </Card>
    </section>
  );
}
