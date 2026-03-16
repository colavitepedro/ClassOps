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
  firstLabId: number | null;
  selectedLabId: number | null;
  selectedLabLabel: string;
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
  firstLabId,
  selectedLabId,
  selectedLabLabel,
  summary,
  alerts,
  recentRows,
  buttonClassName,
  registerMovimentacaoEstoque,
}: StockOverviewPanelProps) {
  return (
    <>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Itens presentes no escopo"
          value={String(summary.item_count ?? 0)}
          hint={
            activeLab === "all"
              ? "Catálogo com saldo em laboratórios acessíveis"
              : "Itens com saldo registrado no laboratório ativo"
          }
          emphasis="violet"
        />
        <MetricCard
          title="Laboratórios no escopo"
          value={String(summary.labs_count ?? 0)}
          hint={
            activeLab === "all"
              ? "Consolidação permitida nesta visão"
              : "Operação focada no laboratório ativo"
          }
          emphasis="info"
        />
        <MetricCard
          title="Movimentações no mês"
          value={String(summary.movimentacoes_mes ?? 0)}
          hint="Entradas, saídas e ajustes"
          emphasis="warning"
        />
        <MetricCard
          title="Saldo total visível"
          value={formatNumber(Number(summary.saldo_total ?? 0))}
          hint={`${summary.itens_sem_saldo ?? 0} item(ns) sem saldo e ${summary.itens_criticos ?? 0} com saldo crítico`}
          emphasis="success"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.92fr_1.08fr]">
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                  Alertas de reposição
                </h2>
                <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                  Prioriza itens sem saldo e saldos críticos no contexto atual.
                </p>
              </div>
              <Link
                href={buildStockHref({
                  tab: "balances",
                  lab: selectedLabId ?? firstLabId,
                })}
                className="text-sm font-medium text-[color:var(--color-accent)] hover:underline"
              >
                Abrir consulta completa
              </Link>
            </div>

            {alerts.length > 0 ? (
              <div className="mt-4 space-y-3">
                {alerts.map((row) => {
                  const alert = alertTag(row.alerta_tipo);
                  const tipo = itemTypeTag(row.tipo_controle ?? "C");
                  return (
                    <article
                      key={`${row.id_lab}-${row.id_item}`}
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
                            href={detailHref(
                              row.id_item,
                              row.id_lab,
                              buildStockHref({ tab: "overview", lab: activeLab }),
                            )}
                            className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)] transition hover:bg-[color:var(--color-surface-muted)]"
                          >
                            <Icons.eye className="h-4 w-4" aria-hidden="true" />
                            Detalhes
                          </Link>
                        ) : null}
                      </div>
                      <p className="mt-3 text-sm font-semibold text-[color:var(--color-fg)]">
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

          {selectedLabId ? (
            <Card className="p-5 sm:p-6">
              <div className="space-y-1">
                <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                  Registrar movimentação manual
                </h2>
                <p className="text-sm text-[color:var(--color-muted)]">
                  O laboratório ativo já fica travado no formulário para evitar mistura entre estoques.
                </p>
              </div>
              <StockMovementForm
                action={registerMovimentacaoEstoque}
                buttonClassName={buttonClassName}
                labId={selectedLabId}
                labLabel={selectedLabLabel}
                returnTo={buildStockHref({
                  tab: "overview",
                  lab: selectedLabId,
                })}
              />
            </Card>
          ) : (
            <Card className="p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                Movimentação manual
              </h2>
              <p className="mt-3 text-sm text-[color:var(--color-muted)]">
                Selecione um laboratório específico para registrar entradas, saídas ou ajustes.
              </p>
            </Card>
          )}
        </div>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                Últimas movimentações no contexto
              </h2>
              <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                Resumo rápido do histórico mais recente já respeitando o laboratório ativo.
              </p>
            </div>
            <Link
              href={buildStockHref({
                tab: "movements",
                lab: selectedLabId ?? firstLabId,
              })}
              className="text-sm font-medium text-[color:var(--color-accent)] hover:underline"
            >
              Abrir painel completo
            </Link>
          </div>

          {recentRows.length > 0 ? (
            <div className="mt-4 space-y-3">
              {recentRows.map((row) => {
                const movTag = movementTag(
                  row.tipo_movimentacao,
                  row.direcao_ajuste,
                );
                const origem = originTag(row.origem_movimentacao);
                return (
                  <article
                    key={row.id_movimentacao}
                    className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="text-sm font-semibold text-[color:var(--color-fg)]">
                          {row.nome_item}
                        </h3>
                        <p className="text-sm text-[color:var(--color-muted)]">
                          {row.nome_lab ?? "-"} · {formatDateTime(row.data_movimentacao)} · {row.tecnico_nome ?? "-"}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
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
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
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
