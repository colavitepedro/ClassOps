import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { StockBalancesPanel } from "@/components/estoque/StockBalancesPanel";
import { StockMovementsPanel } from "@/components/estoque/StockMovementsPanel";
import { StockOverviewPanel } from "@/components/estoque/StockOverviewPanel";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { requireTecnico } from "@/lib/auth";
import { parseIdTokenFromLookup } from "@/lib/dashboard";
import {
  monthStartIso,
  parseBalanceOrder,
  parseBalanceStock,
  parseBalanceType,
  parseIsoDate,
  parseMovementOrigin,
  parseMovementType,
  type BalanceRow,
  type MovementRow,
  type OverviewRow,
  type PendingSyncRow,
} from "@/lib/estoque-module";
import {
  buildStockHref,
  getStockLabLabel,
  parsePositivePage,
  parseStockLabValue,
  parseStockTab,
  type StockLabOption,
  type StockLabValue,
} from "@/lib/estoque";
import { runSupabaseRpc } from "@/lib/supabase/rpc";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { registerMovimentacaoEstoque } from "./actions";
import {
  deleteItemEstoqueQuick,
  quickAdjustStock,
  quickSyncAulaStock,
  updateItemEstoqueQuick,
} from "./consulta/actions";

type SearchParams = Promise<{
  tab?: string;
  lab?: string;
  op_lab?: string;
  error?: string;
  message?: string;
  mov_q?: string;
  mov_tipo?: string;
  mov_origem?: string;
  mov_item?: string;
  mov_aula?: string;
  mov_inicio?: string;
  mov_fim?: string;
  mov_page?: string;
  bal_q?: string;
  bal_tipo?: string;
  bal_saldo?: string;
  bal_ordem?: string;
  bal_page?: string;
}>;

interface EstoquePageProps {
  searchParams: SearchParams;
}

const subtleBlueButtonClass =
  "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)] shadow-sm hover:border-[color:var(--tone-info-border)] hover:bg-[color:var(--tone-info-bg)] hover:text-[color:var(--tone-info-fg)] hover:brightness-95 hover:shadow-md";

function resolveOperationLab(
  selectedLabId: number | null,
  requestedOperationLab: StockLabValue | null,
  labs: StockLabOption[],
  firstLabId: number | null,
) {
  if (selectedLabId) {
    return selectedLabId;
  }

  if (
    typeof requestedOperationLab === "number" &&
    labs.some((lab) => lab.id_lab === requestedOperationLab)
  ) {
    return requestedOperationLab;
  }

  return firstLabId;
}

export default async function EstoquePage({ searchParams }: EstoquePageProps) {
  const session = await requireTecnico();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const isAdmin = session.tecnico.is_admin;
  const tab = parseStockTab(params.tab);

  const { data: labsData, error: labsError } = await supabase
    .from("laboratorio")
    .select("id_lab, nome_lab, local_lab")
    .order("nome_lab");

  const labs = (labsData ?? []) as StockLabOption[];
  const firstLabId = labs[0]?.id_lab ?? null;
  const requestedLab = parseStockLabValue(params.lab);
  const requestedOperationLab = parseStockLabValue(params.op_lab);

  let activeLab: StockLabValue | null = requestedLab;
  if (!activeLab) {
    activeLab = tab === "overview" && isAdmin ? "all" : firstLabId;
  }

  if (activeLab === "all" && tab !== "overview") {
    activeLab = firstLabId;
  }

  if (
    typeof activeLab === "number" &&
    !labs.some((lab) => lab.id_lab === activeLab)
  ) {
    activeLab = firstLabId;
  }

  const selectedLabId = typeof activeLab === "number" ? activeLab : null;
  const selectedLab =
    selectedLabId !== null
      ? labs.find((lab) => lab.id_lab === selectedLabId) ?? null
      : null;
  const operationLabId = resolveOperationLab(
    selectedLabId,
    requestedOperationLab,
    labs,
    firstLabId,
  );
  const operationLab =
    operationLabId !== null
      ? labs.find((lab) => lab.id_lab === operationLabId) ?? null
      : null;
  const selectedLabLabel = selectedLab
    ? getStockLabLabel(selectedLab)
    : "Todos os laboratórios acessíveis";
  const operationLabLabel = operationLab
    ? getStockLabLabel(operationLab)
    : "Nenhum laboratório disponível";
  const stockNavigationParams =
    activeLab === "all" && operationLabId ? { op_lab: operationLabId } : undefined;
  const detailTabLab = selectedLabId ?? operationLabId ?? firstLabId;
  const noLabsAvailable = labs.length === 0;
  const monthStart = monthStartIso();

  const movementFilters = {
    term: (params.mov_q ?? "").trim(),
    tipo: parseMovementType(params.mov_tipo),
    origem: parseMovementOrigin(params.mov_origem),
    item: (params.mov_item ?? "").trim(),
    aula: (params.mov_aula ?? "").trim(),
    dataInicio: parseIsoDate(params.mov_inicio),
    dataFim: parseIsoDate(params.mov_fim),
    page: parsePositivePage(params.mov_page),
  };
  const balanceFilters = {
    term: (params.bal_q ?? "").trim(),
    tipo: parseBalanceType(params.bal_tipo),
    saldo: parseBalanceStock(params.bal_saldo),
    ordem: parseBalanceOrder(params.bal_ordem),
    page: parsePositivePage(params.bal_page),
  };

  const movementItemId = parseIdTokenFromLookup(movementFilters.item);
  const movementAulaId = parseIdTokenFromLookup(movementFilters.aula);

  const overviewPromise =
    tab === "overview"
      ? Promise.all([
          runSupabaseRpc<OverviewRow>(supabase, "get_estoque_overview", {
            p_lab_id: selectedLabId ?? undefined,
            p_month_start: monthStart,
            p_alert_limit: 8,
          }),
          runSupabaseRpc<MovementRow>(supabase, "list_movimentacoes_estoque", {
            p_lab_id: selectedLabId ?? undefined,
            p_page: 1,
            p_page_size: 6,
          }),
        ])
      : Promise.resolve(null);

  const movementsPromise =
    tab === "movements" && selectedLabId
      ? runSupabaseRpc<MovementRow>(supabase, "list_movimentacoes_estoque", {
          p_query: movementFilters.term || null,
          p_tipo: movementFilters.tipo,
          p_lab_id: selectedLabId,
          p_item_id: movementItemId,
          p_id_aula: movementAulaId,
          p_data_inicio: movementFilters.dataInicio,
          p_data_fim: movementFilters.dataFim,
          p_page: movementFilters.page,
          p_page_size: 30,
          p_origem: movementFilters.origem,
        })
      : Promise.resolve(null);

  const balancesPromise =
    tab === "balances" && selectedLabId
      ? runSupabaseRpc<BalanceRow>(supabase, "list_estoque_consulta", {
          p_query: balanceFilters.term || null,
          p_tipo: balanceFilters.tipo,
          p_lab_id: selectedLabId,
          p_saldo: balanceFilters.saldo,
          p_ordem: balanceFilters.ordem,
          p_page: balanceFilters.page,
          p_page_size: 30,
        })
      : Promise.resolve(null);

  const pendingSyncPromise =
    tab === "balances" && selectedLabId
      ? supabase
          .from("aula_item")
          .select(
            "id_aula,qtd_usada,qtd_sincronizada,item:item_estoque!inner(nome_item,unidade_medida),aula:aula!inner(id_aula,id_lab,data_aula,inicio_aula,turma:id_turma(id_turma,codigo_turma,ano,semestre_letivo,turno,disciplina:id_disciplina(nome)),laboratorio:id_lab(nome_lab))",
          )
          .gt("qtd_usada", 0)
          .eq("aula.id_lab", selectedLabId)
          .order("data_aula", { foreignTable: "aula", ascending: true })
          .order("inicio_aula", { foreignTable: "aula", ascending: true })
          .limit(12)
      : Promise.resolve(null);

  const [overviewResult, movementsResult, balancesResult, pendingSyncResult] = await Promise.all([
    overviewPromise,
    movementsPromise,
    balancesPromise,
    pendingSyncPromise,
  ]);

  const overviewRows = overviewResult?.[0].data ?? [];
  const overviewSummary = overviewRows[0] ?? {
    item_count: 0,
    labs_count: 0,
    movimentacoes_mes: 0,
    saldo_total: 0,
    itens_sem_saldo: 0,
    itens_criticos: 0,
  };
  const overviewAlerts = overviewRows.filter((row) => row.id_item && row.id_lab);
  const overviewRecent = overviewResult?.[1].data ?? [];

  const movementRows = movementsResult?.data ?? [];
  const movementTotalCount = movementRows[0]?.total_count ?? 0;
  const movementTotalPages = Math.max(1, Math.ceil(movementTotalCount / 30));
  const movementCurrentHref = buildStockHref({
    tab: "movements",
    lab: activeLab,
    params: {
      ...stockNavigationParams,
      mov_q: movementFilters.term || null,
      mov_tipo: movementFilters.tipo !== "all" ? movementFilters.tipo : null,
      mov_origem:
        movementFilters.origem !== "all" ? movementFilters.origem : null,
      mov_item: movementFilters.item || null,
      mov_aula: movementFilters.aula || null,
      mov_inicio: movementFilters.dataInicio,
      mov_fim: movementFilters.dataFim,
      mov_page: movementFilters.page > 1 ? movementFilters.page : null,
    },
  });

  const pendingSyncRows: PendingSyncRow[] = ((pendingSyncResult?.data as Array<Record<string, unknown>> | null) ?? [])
    .map((row) => {
      const qtdUsada = Number(row.qtd_usada ?? 0);
      const qtdSincronizada = Number(row.qtd_sincronizada ?? 0);
      const pendente = qtdUsada - qtdSincronizada;
      const aula = (row.aula as Record<string, unknown> | null) ?? null;
      const item = (row.item as Record<string, unknown> | null) ?? null;
      const turma = (aula?.turma as Record<string, unknown> | null) ?? null;
      const disciplina = (turma?.disciplina as Record<string, unknown> | null) ?? null;
      const laboratorio = (aula?.laboratorio as Record<string, unknown> | null) ?? null;

      return {
        id_aula: Number(row.id_aula ?? 0),
        id_lab: Number(aula?.id_lab ?? selectedLabId ?? 0),
        nome_lab: String(laboratorio?.nome_lab ?? selectedLab?.nome_lab ?? "-"),
        data_aula: String(aula?.data_aula ?? ""),
        inicio_aula: String(aula?.inicio_aula ?? "00:00"),
        nome_item: String(item?.nome_item ?? "Item"),
        unidade_medida: String(item?.unidade_medida ?? "un"),
        qtd_pendente: pendente,
        qtd_usada: qtdUsada,
        qtd_sincronizada: qtdSincronizada,
        id_turma: turma?.id_turma ? Number(turma.id_turma) : null,
        codigo_turma: turma?.codigo_turma ? String(turma.codigo_turma) : null,
        ano: turma?.ano ? Number(turma.ano) : null,
        semestre_letivo: turma?.semestre_letivo ? Number(turma.semestre_letivo) : null,
        turno: turma?.turno ? String(turma.turno) : null,
        disciplina_nome: disciplina?.nome ? String(disciplina.nome) : null,
        total_count: 0,
      } satisfies PendingSyncRow;
    })
    .filter((row) => Math.abs(Number(row.qtd_pendente ?? 0)) > 0.0001);

  const balanceRows = balancesResult?.data ?? [];
  const balanceTotalCount = balanceRows[0]?.total_count ?? 0;
  const balanceTotalPages = Math.max(1, Math.ceil(balanceTotalCount / 30));
  const balanceCurrentHref = buildStockHref({
    tab: "balances",
    lab: activeLab,
    params: {
      ...stockNavigationParams,
      bal_q: balanceFilters.term || null,
      bal_tipo: balanceFilters.tipo !== "all" ? balanceFilters.tipo : null,
      bal_saldo: balanceFilters.saldo !== "all" ? balanceFilters.saldo : null,
      bal_ordem: balanceFilters.ordem !== "nome" ? balanceFilters.ordem : null,
      bal_page: balanceFilters.page > 1 ? balanceFilters.page : null,
    },
  });
  const balanceVisibleTotal = balanceRows.reduce(
    (acc, row) => acc + Number(row.quantidade_atual ?? 0),
    0,
  );
  const balanceZeroCount = balanceRows.filter(
    (row) => Number(row.quantidade_atual ?? 0) <= 0,
  ).length;

  const mergedError =
    params.error ??
    labsError?.message ??
    overviewResult?.[0].error ??
    overviewResult?.[1].error ??
    movementsResult?.error ??
    balancesResult?.error ??
    pendingSyncResult?.error?.message ??
    undefined;

  return (
    <div className="space-y-7">
      <CrudPageHeader
        title="Estoque"
        description="Consultas e movimentações por laboratório."
      />

      <FeedbackBanner error={mergedError} message={params.message} />

      <Card className="overflow-hidden border-[color:var(--color-border-strong)] p-6 sm:p-7">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.78fr)]">
          <div className="space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--color-muted)]">
                Módulo de estoque
              </p>
              <div className="space-y-1.5">
                <h2 className="text-xl font-semibold text-[color:var(--color-fg)]">
                  Operações de estoque
                </h2>
                <p className="max-w-2xl text-sm text-[color:var(--color-muted)]">
                  Consulte saldos, acompanhe movimentações e trabalhe sempre com um laboratório bem definido.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {([
                ["overview", "Visão geral"],
                ["movements", "Últimas movimentações"],
                ["balances", "Consulta por saldo"],
              ] as const).map(([tabValue, label]) => (
                <Link
                  key={tabValue}
                  href={buildStockHref({
                    tab: tabValue,
                    lab: tabValue === "overview" ? activeLab : detailTabLab,
                    params: stockNavigationParams,
                  })}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition ${
                    tab === tabValue
                      ? "border-[color:var(--color-accent)] bg-[color:var(--color-accent)]/10 text-[color:var(--color-accent)] shadow-sm"
                      : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)] hover:bg-[color:var(--color-surface-muted)]"
                  }`}
                >
                  {label}
                </Link>
              ))}
            </div>

            <form
              action="/dashboard/estoque"
              method="get"
              className={`grid gap-3 rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] p-4 ${
                activeLab === "all"
                  ? "lg:grid-cols-[minmax(220px,1fr)_minmax(220px,1fr)_auto] lg:items-end"
                  : "sm:grid-cols-[minmax(260px,1fr)_auto] sm:items-end"
              }`}
            >
              <input type="hidden" name="tab" value={tab} />

              <label className="space-y-2 text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Laboratório da visualização
                <select
                  name="lab"
                  defaultValue={
                    activeLab === "all"
                      ? "all"
                      : selectedLabId
                        ? String(selectedLabId)
                        : ""
                  }
                  className="h-12 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm font-medium text-[color:var(--color-fg)] shadow-sm"
                >
                  {isAdmin && tab === "overview" ? (
                    <option value="all">Todos os laboratórios acessíveis</option>
                  ) : null}
                  {labs.map((lab) => (
                    <option key={lab.id_lab} value={lab.id_lab}>
                      {getStockLabLabel(lab)}
                    </option>
                  ))}
                </select>
              </label>

              {activeLab === "all" ? (
                <label className="space-y-2 text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Laboratório para alterações
                  <select
                    name="op_lab"
                    defaultValue={operationLabId ? String(operationLabId) : ""}
                    className="h-12 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm font-medium text-[color:var(--color-fg)] shadow-sm"
                    disabled={noLabsAvailable}
                  >
                    {labs.map((lab) => (
                      <option key={lab.id_lab} value={lab.id_lab}>
                        {getStockLabLabel(lab)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : stockNavigationParams?.op_lab ? (
                <input type="hidden" name="op_lab" value={stockNavigationParams.op_lab} />
              ) : null}

              <Button type="submit" variant="secondary" className="h-12 px-5 sm:self-end">
                Atualizar visão
              </Button>
            </form>
          </div>

          <section className="rounded-[calc(var(--radius-xl)+2px)] border border-[color:var(--tone-info-border)] bg-[linear-gradient(180deg,rgba(217,239,255,0.65),rgba(248,250,252,0.98))] p-5 shadow-[0_18px_35px_rgba(15,23,42,0.08)]">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[color:var(--tone-info-border)] bg-[color:var(--color-surface)] text-[color:var(--tone-info-fg)] shadow-sm">
                <Icons.box className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--tone-info-fg)]/80">
                  Contexto operacional
                </p>
                <h3 className="text-lg font-semibold leading-tight text-[color:var(--color-fg)]">
                  {operationLabLabel}
                </h3>
                <p className="text-sm text-[color:var(--color-muted)]">
                  O estoque sempre é alterado dentro de um laboratório específico. A visão consolidada continua restrita à consulta.
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-3">
              <div className="rounded-[var(--radius-xl)] border border-[color:var(--tone-info-border)]/70 bg-[color:var(--color-surface)]/84 px-4 py-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[color:var(--tone-info-fg)]/75">
                  Laboratório ativo para alterações
                </p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">
                  {operationLabLabel}
                </p>
              </div>

              <div className="rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]/80 px-4 py-3.5">
                <p className="text-sm text-[color:var(--color-muted)]">
                  Cadastros de reagentes, consumíveis, equipamentos e movimentações manuais seguem o laboratório operacional definido acima.
                </p>
              </div>

              <div className="rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]/80 px-4 py-3.5">
                <p className="text-sm text-[color:var(--color-muted)]">
                  Quando estiver em “Todos os laboratórios acessíveis”, ajuste separadamente o laboratório da visualização e o laboratório das alterações.
                </p>
              </div>
            </div>
          </section>
        </div>
      </Card>

      {tab === "overview" ? (
        <StockOverviewPanel
          activeLab={activeLab}
          operationLabId={operationLabId}
          operationLabLabel={operationLabLabel}
          overviewTargetLabId={detailTabLab}
          stockNavigationParams={stockNavigationParams}
          summary={overviewSummary}
          alerts={overviewAlerts}
          recentRows={overviewRecent}
          buttonClassName={subtleBlueButtonClass}
          registerMovimentacaoEstoque={registerMovimentacaoEstoque}
        />
      ) : null}

      {tab === "movements" ? (
        noLabsAvailable || !selectedLabId ? (
          <Card className="p-8 text-center">
            <p className="text-base font-semibold text-[color:var(--color-fg)]">
              Nenhum laboratório acessível encontrado.
            </p>
            <p className="mt-2 text-sm text-[color:var(--color-muted)]">
              Vincule um laboratório ao seu perfil para consultar movimentações.
            </p>
          </Card>
        ) : (
          <StockMovementsPanel
            activeLab={activeLab}
            selectedLabId={selectedLabId}
            selectedLabLabel={selectedLabLabel}
            filters={movementFilters}
            rows={movementRows}
            totalCount={movementTotalCount}
            totalPages={movementTotalPages}
            currentHref={movementCurrentHref}
            buttonClassName={subtleBlueButtonClass}
          />
        )
      ) : null}

      {tab === "balances" ? (
        noLabsAvailable || !selectedLabId ? (
          <Card className="p-8 text-center">
            <p className="text-base font-semibold text-[color:var(--color-fg)]">
              Nenhum laboratório acessível encontrado.
            </p>
            <p className="mt-2 text-sm text-[color:var(--color-muted)]">
              Vincule um laboratório ao seu perfil para consultar saldos.
            </p>
          </Card>
        ) : (
          <StockBalancesPanel
            activeLab={activeLab}
            selectedLab={selectedLab}
            selectedLabId={selectedLabId}
            filters={balanceFilters}
            rows={balanceRows}
            totalCount={balanceTotalCount}
            totalPages={balanceTotalPages}
            visibleTotal={balanceVisibleTotal}
            zeroCount={balanceZeroCount}
            currentHref={balanceCurrentHref}
            buttonClassName={subtleBlueButtonClass}
            updateItemEstoqueQuick={updateItemEstoqueQuick}
            quickAdjustStock={quickAdjustStock}
            deleteItemEstoqueQuick={deleteItemEstoqueQuick}
            pendingSyncRows={pendingSyncRows}
            pendingSyncTotalCount={pendingSyncRows.length}
            quickSyncAulaStock={quickSyncAulaStock}
          />
        )
      ) : null}
    </div>
  );
}
