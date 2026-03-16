import Link from "next/link";

import { MetricCard } from "@/components/dashboard/MetricCard";
import { StockMovementForm } from "@/components/estoque/StockMovementForm";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import {
  alertTag,
  formatDateTime,
  formatNumber,
  itemTypeTag,
  movementTag,
  originTag,
  resolveAulaLabel,
  type MovementRow,
  type OverviewRow,
} from "@/lib/estoque-module";
import { buildStockHref, type StockLabValue } from "@/lib/estoque";

interface StockOverviewPanelProps {
  activeLab: StockLabValue | null;
  operationLabId: number | null;
  operationLabLabel: string;
  overviewTargetLabId: number | null;
  stockNavigationParams?: {
    op_lab: number;
  };
  summary: Pick<
    OverviewRow,
    | "item_count"
    | "labs_count"
    | "movimentacoes_mes"
    | "saldo_total"
    | "itens_sem_saldo"
    | "itens_criticos"
  >;
  alerts: OverviewRow[];
  recentRows: MovementRow[];
  buttonClassName: string;
  registerMovimentacaoEstoque: (formData: FormData) => void | Promise<void>;
}

function detailHref(idItem: number, lab: number, from: string) {
  return `/dashboard/estoque/item/${idItem}?lab=${lab}&from=${encodeURIComponent(from)}`;
}

export function StockOverviewPanel({
  activeLab,
  operationLabId,
  operationLabLabel,
  overviewTargetLabId,
  stockNavigationParams,
  summary,
  alerts,
  recentRows,
  buttonClassName,
  registerMovimentacaoEstoque,
}: StockOverviewPanelProps) {
  const overviewHref = buildStockHref({
    tab: "overview",
    lab: activeLab,
    params: stockNavigationParams,
  });
  const balanceHref = overviewTargetLabId
    ? buildStockHref({
        tab: "balances",
        lab: overviewTargetLabId,
        params: stockNavigationParams,
      })
    : null;
  const movementsHref = overviewTargetLabId
    ? buildStockHref({
        tab: "movements",
        lab: overviewTargetLabId,
        params: stockNavigationParams,
      })
    : null;

  return (
    <>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Itens no escopo"
          value={String(summary.item_count ?? 0)}
          hint={
            activeLab === "all"
              ? "Catálogo com saldo em laboratórios acessíveis"
              : "Itens com saldo no laboratório ativo"
          }
          emphasis="violet"
        />
        <MetricCard
          title="Laboratórios"
          value={String(summary.labs_count ?? 0)}
          hint={activeLab === "all" ? "Visão consolidada" : "Laboratório ativo"}
          emphasis="info"
        />
        <MetricCard
          title="Movimentações no mês"
          value={String(summary.movimentacoes_mes ?? 0)}
          hint="Entradas, saídas e ajustes"
          emphasis="warning"
        />
        <MetricCard
          title="Saldo visível"
          value={formatNumber(Number(summary.saldo_total ?? 0))}
          hint={`${summary.itens_sem_saldo ?? 0} sem saldo e ${summary.itens_criticos ?? 0} críticos`}
          emphasis="success"
        />
      </section>

      <section className="grid gap-7 xl:grid-cols-[0.92fr_1.08fr]">
        <div className="space-y-7">
          <Card className="p-6 sm:p-7">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                Alertas de reposição
              </h2>
              {balanceHref ? (
                <Link
                  href={balanceHref}
                  className="inline-flex min-h-10 items-center rounded-full border border-[color:var(--color-border)] px-4 py-2 text-sm font-medium text-[color:var(--color-fg)] transition hover:bg-[color:var(--color-surface-muted)]"
                >
                  Ver consulta
                </Link>
              ) : null}
            </div>

            {alerts.length > 0 ? (
              <div className="mt-5 space-y-4">
                {alerts.map((row) => {
                  const alert = alertTag(row.alerta_tipo);
                  const tipo = itemTypeTag(row.tipo_controle ?? "C");

                  return (
                    <article
                      key={`${row.id_lab}-${row.id_item}`}
                      className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-semibold text-[color:var(--color-fg)]">
                              {row.nome_item}
                            </h3>
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tipo.className}`}
                            >
                              {tipo.label}
                            </span>
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${alert.className}`}
                            >
                              {alert.label}
                            </span>
                          </div>
                          <p className="text-sm text-[color:var(--color-muted)]">
                            {row.nome_lab} · {row.unidade_medida}
                          </p>
                        </div>

                        {row.id_item && row.id_lab ? (
                          <Link
                            href={detailHref(row.id_item, row.id_lab, overviewHref)}
                            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[color:var(--color-border)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)] transition hover:bg-[color:var(--color-surface-muted)]"
                          >
                            <Icons.eye className="h-4 w-4" aria-hidden="true" />
                            Detalhes
                          </Link>
                        ) : null}
                      </div>

                      <p className="mt-4 text-sm font-semibold text-[color:var(--color-fg)]">
                        Saldo atual: {formatNumber(Number(row.quantidade_atual ?? 0))}
                      </p>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 text-sm text-[color:var(--color-muted)]">
                Nenhum alerta de saldo no recorte atual.
              </p>
            )}
          </Card>

          {operationLabId ? (
            <Card className="p-6 sm:p-7">
              <div className="space-y-1.5">
                <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                  Registrar movimentação
                </h2>
                <p className="text-sm text-[color:var(--color-muted)]">
                  Operação ativa em {operationLabLabel}.
                </p>
              </div>
              <StockMovementForm
                action={registerMovimentacaoEstoque}
                buttonClassName={buttonClassName}
                labId={operationLabId}
                labLabel={operationLabLabel}
                returnTo={overviewHref}
              />
            </Card>
          ) : (
            <Card className="p-6 sm:p-7">
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                Registrar movimentação
              </h2>
              <p className="mt-3 text-sm text-[color:var(--color-muted)]">
                Nenhum laboratório acessível disponível para alterações.
              </p>
            </Card>
          )}
        </div>

        <Card className="p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Últimas movimentações
            </h2>
            {movementsHref ? (
              <Link
                href={movementsHref}
                className="inline-flex min-h-10 items-center rounded-full border border-[color:var(--color-border)] px-4 py-2 text-sm font-medium text-[color:var(--color-fg)] transition hover:bg-[color:var(--color-surface-muted)]"
              >
                Ver histórico
              </Link>
            ) : null}
          </div>

          {recentRows.length > 0 ? (
            <div className="mt-5 space-y-4">
              {recentRows.map((row) => {
                const movTag = movementTag(
                  row.tipo_movimentacao,
                  row.direcao_ajuste,
                );
                const origem = originTag(row.origem_movimentacao);

                return (
                  <article
                    key={row.id_movimentacao}
                    className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <h3 className="text-sm font-semibold text-[color:var(--color-fg)]">
                          {row.nome_item}
                        </h3>
                        <p className="text-sm text-[color:var(--color-muted)]">
                          {row.nome_lab ?? "-"} · {formatDateTime(row.data_movimentacao)} ·{" "}
                          {row.tecnico_nome ?? "-"}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2.5">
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
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                      <p className="font-semibold text-[color:var(--color-fg)]">
                        Quantidade: {formatNumber(Number(row.qtd_movimentacao ?? 0))}
                      </p>
                      <p className="text-[color:var(--color-muted)]">
                        Aula: {resolveAulaLabel(row)}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="mt-4 text-sm text-[color:var(--color-muted)]">
              Ainda não há movimentações no contexto atual.
            </p>
          )}
        </Card>
      </section>
    </>
  );
}
