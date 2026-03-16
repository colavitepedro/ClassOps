import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import {
  formatDate,
  formatDateTime,
  formatNumber,
  itemTypeTag,
  movementTag,
  originTag,
  resolveAulaLabel,
  type MovementOriginFilter,
  type MovementRow,
  type MovementTypeFilter,
} from "@/lib/estoque-module";
import { buildStockHref, type StockLabValue } from "@/lib/estoque";

type MovementFilters = {
  term: string;
  tipo: MovementTypeFilter;
  origem: MovementOriginFilter;
  item: string;
  aula: string;
  dataInicio: string | null;
  dataFim: string | null;
  page: number;
};

interface StockMovementsPanelProps {
  activeLab: StockLabValue | null;
  selectedLabId: number;
  selectedLabLabel: string;
  filters: MovementFilters;
  rows: MovementRow[];
  totalCount: number;
  totalPages: number;
  currentHref: string;
  buttonClassName: string;
}

function detailHref(idItem: number, lab: number, from: string) {
  return `/dashboard/estoque/item/${idItem}?lab=${lab}&from=${encodeURIComponent(from)}`;
}

function pageHref(lab: StockLabValue | null, page: number, filters: MovementFilters) {
  return buildStockHref({
    tab: "movements",
    lab,
    params: {
      mov_q: filters.term || null,
      mov_tipo: filters.tipo !== "all" ? filters.tipo : null,
      mov_origem: filters.origem !== "all" ? filters.origem : null,
      mov_item: filters.item || null,
      mov_aula: filters.aula || null,
      mov_inicio: filters.dataInicio,
      mov_fim: filters.dataFim,
      mov_page: page > 1 ? page : null,
    },
  });
}

export function StockMovementsPanel({
  activeLab,
  selectedLabId,
  selectedLabLabel,
  filters,
  rows,
  totalCount,
  totalPages,
  currentHref,
  buttonClassName,
}: StockMovementsPanelProps) {
  return (
    <section className="space-y-6">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Painel de últimas movimentações
            </h2>
            <p className="mt-1 text-sm text-[color:var(--color-muted)]">
              Feed paginado por data decrescente, com filtros por origem, item, aula e período.
            </p>
          </div>
          <Link
            href={buildStockHref({
              tab: "movements",
              lab: selectedLabId,
            })}
            className="rounded-full border border-[color:var(--color-border)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)] transition hover:text-[color:var(--color-fg)]"
          >
            Limpar filtros
          </Link>
        </div>

        <form
          action="/dashboard/estoque"
          method="get"
          className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          <input type="hidden" name="tab" value="movements" />
          <input type="hidden" name="lab" value={selectedLabId} />

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Buscar
            </label>
            <Input
              name="mov_q"
              defaultValue={filters.term}
              placeholder="Item, observação, técnico ou turma"
              className="h-11 min-w-0"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Tipo
            </label>
            <select
              name="mov_tipo"
              defaultValue={filters.tipo}
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            >
              <option value="all">Todos os tipos</option>
              <option value="E">Entrada</option>
              <option value="S">Saída</option>
              <option value="A">Ajuste</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Origem
            </label>
            <select
              name="mov_origem"
              defaultValue={filters.origem}
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            >
              <option value="all">Todas as origens</option>
              <option value="manual">Manual</option>
              <option value="aula_sync">Sincronização da aula</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Item
            </label>
            <FkAutocomplete
              name="mov_item"
              defaultValue={filters.item}
              placeholder="Digite o item"
              lookupEndpoint="/api/lookups/itens"
              lookupParams={{
                lab_id: selectedLabId,
                only_movable: true,
              }}
              className="h-11 min-w-0"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Aula
            </label>
            <FkAutocomplete
              name="mov_aula"
              defaultValue={filters.aula}
              placeholder="Digite a aula"
              lookupEndpoint="/api/lookups/aulas"
              lookupParams={{ lab_id: selectedLabId }}
              className="h-11 min-w-0"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Período
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Input
                name="mov_inicio"
                type="date"
                defaultValue={filters.dataInicio ?? ""}
                className="h-11 min-w-0"
              />
              <Input
                name="mov_fim"
                type="date"
                defaultValue={filters.dataFim ?? ""}
                className="h-11 min-w-0"
              />
            </div>
          </div>

          <div className="flex items-end md:col-span-2 xl:col-span-3 xl:justify-end">
            <Button
              type="submit"
              variant="secondary"
              className={`w-full md:w-auto md:min-w-[180px] ${buttonClassName}`}
            >
              <Icons.filter className="h-4 w-4" aria-hidden="true" />
              Aplicar filtros
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Histórico recente
            </h2>
            <p className="mt-1 text-sm text-[color:var(--color-muted)]">
              Laboratório ativo: {selectedLabLabel}
            </p>
          </div>
          <span className="text-sm text-[color:var(--color-muted)]">
            {totalCount} registro(s)
          </span>
        </div>

        {rows.length > 0 ? (
          <div className="mt-4 space-y-3">
            {rows.map((row) => {
              const movTag = movementTag(
                row.tipo_movimentacao,
                row.direcao_ajuste,
              );
              const origem = originTag(row.origem_movimentacao);
              const tipo = itemTypeTag(row.tipo_controle);

              return (
                <article
                  key={row.id_movimentacao}
                  className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[color:var(--color-fg)]">
                          {row.nome_item}
                        </h3>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tipo.className}`}
                        >
                          {tipo.label}
                        </span>
                      </div>
                      <p className="text-sm text-[color:var(--color-muted)]">
                        {formatDateTime(row.data_movimentacao)} · {row.tecnico_nome ?? "-"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${origem.className}`}
                      >
                        {origem.label}
                      </span>
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${movTag.className}`}
                      >
                        {movTag.label}
                      </span>
                      <Link
                        href={detailHref(row.id_item, selectedLabId, currentHref)}
                        className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)] transition hover:bg-[color:var(--color-surface-muted)]"
                      >
                        <Icons.eye className="h-4 w-4" aria-hidden="true" />
                        Item
                      </Link>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-3 md:grid-cols-[auto_1fr]">
                    <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                      Quantidade: {formatNumber(Number(row.qtd_movimentacao ?? 0))}
                    </p>
                    <p className="text-sm text-[color:var(--color-muted)]">
                      Aula: {resolveAulaLabel(row)}
                      {row.aula_data
                        ? ` · ${formatDate(row.aula_data)} ${row.aula_inicio?.slice(0, 5) ?? ""}`
                        : ""}
                    </p>
                  </div>

                  {row.observacao ? (
                    <p className="mt-2 text-sm text-[color:var(--color-muted)]">
                      {row.observacao}
                    </p>
                  ) : null}
                </article>
              );
            })}

            {totalPages > 1 ? (
              <div className="flex flex-col gap-2 border-t border-[color:var(--color-border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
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
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] ${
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
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] ${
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
              </div>
            ) : null}
          </div>
        ) : (
          <p className="mt-4 text-sm text-[color:var(--color-muted)]">
            Nenhuma movimentação encontrada para o laboratório e filtros atuais.
          </p>
        )}
      </Card>
    </section>
  );
}
