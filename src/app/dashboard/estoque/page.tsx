import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { StockMovementForm } from "@/components/estoque/StockMovementForm";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { parseIdTokenFromLookup } from "@/lib/dashboard";
import { getItemLookupLabelById, getLaboratorioLookupLabelById } from "@/lib/lookups";
import { runSupabaseRpc } from "@/lib/supabase/rpc";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildTurmaBaseLabel } from "@/lib/turma-label";

import { registerMovimentacaoEstoque } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  mov_q?: string;
  mov_tipo?: string;
  mov_lab?: string;
  mov_item?: string;
  mov_aula?: string;
  mov_inicio?: string;
  mov_fim?: string;
  mov_page?: string;
}>;

interface EstoquePageProps {
  searchParams: SearchParams;
}

type MovementTypeFilter = "all" | "E" | "S" | "A";
type MovementAulaFilter = "all" | "with" | "without";

type EstoqueDashboardMetricRow = {
  item_count: number;
  labs_count: number;
  movimentacoes_mes: number;
  saldo_total: number | string;
};

type MovementRow = {
  id_movimentacao: number;
  data_movimentacao: string;
  tipo_movimentacao: "E" | "S" | "A";
  direcao_ajuste: string | null;
  qtd_movimentacao: number | string;
  observacao: string | null;
  origem_movimentacao: "manual" | "aula_sync";
  aula_snapshot: {
    label?: string | null;
  } | null;
  tecnico_nome: string | null;
  id_aula: number | null;
  aula_data: string | null;
  aula_inicio: string | null;
  id_turma: number | null;
  codigo_turma: string | null;
  ano: number | null;
  semestre_letivo: number | null;
  turno: string | null;
  disciplina_nome: string | null;
  id_lab: number | null;
  nome_lab: string | null;
  id_item: number;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: "A" | "B" | "C";
  total_count: number;
};

type SaldoRow = {
  id_estoque: number;
  id_item: number;
  quantidade_atual: number | string;
  estoque: {
    id_lab: number;
    laboratorio: { nome_lab: string } | null;
  } | null;
  item: {
    nome_item: string;
    unidade_medida: string;
    tipo_controle: "A" | "B" | "C";
  } | null;
};

const subtleBlueButtonClass =
  "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)] shadow-sm hover:border-[color:var(--tone-info-border)] hover:bg-[color:var(--tone-info-bg)] hover:text-[color:var(--tone-info-fg)] hover:brightness-95 hover:shadow-md";

function monthStartIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
  }).format(new Date(`${value}T00:00:00`));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(value);
}

function movementTag(tipo: "E" | "S" | "A", direcao: string | null) {
  if (tipo === "E") {
    return {
      label: "Entrada",
      className:
        "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
    };
  }

  if (tipo === "S") {
    return {
      label: "Saída",
      className:
        "border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] text-[color:var(--tone-danger-fg)]",
    };
  }

  return {
    label: `Ajuste ${direcao ?? ""}`.trim(),
    className:
      "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
  };
}

function originTag(origem: "manual" | "aula_sync") {
  if (origem === "aula_sync") {
    return {
      label: "Sincronização da aula",
      className:
        "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]",
    };
  }

  return {
    label: "Manual",
    className:
      "border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-muted)]",
  };
}

function itemTypeTag(tipo: "A" | "B" | "C") {
  if (tipo === "A") {
    return {
      label: "Equipamento",
      className:
        "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]",
    };
  }

  if (tipo === "B") {
    return {
      label: "Reagente",
      className:
        "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
    };
  }

  return {
    label: "Consumível",
    className:
      "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
  };
}

function parseMovementType(value: string | undefined): MovementTypeFilter {
  if (value === "E" || value === "S" || value === "A") {
    return value;
  }
  return "all";
}

function parseMovementAula(value: string | undefined): MovementAulaFilter {
  if (value === "with" || value === "without") {
    return value;
  }
  return "all";
}

function parseIsoDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  return value;
}

function parsePage(value: string | undefined) {
  const parsed = Number(value ?? "1");
  if (!Number.isInteger(parsed) || parsed <= 1) {
    return 1;
  }
  return parsed;
}

function pageHref(
  page: number,
  current: {
    term: string;
    tipo: MovementTypeFilter;
    idLab: number | null;
    idItem: number | null;
    aula: MovementAulaFilter;
    dataInicio: string | null;
    dataFim: string | null;
  },
) {
  const params = new URLSearchParams();
  if (current.term) params.set("mov_q", current.term);
  if (current.tipo !== "all") params.set("mov_tipo", current.tipo);
  if (current.idLab) params.set("mov_lab", String(current.idLab));
  if (current.idItem) params.set("mov_item", String(current.idItem));
  if (current.aula !== "all") params.set("mov_aula", current.aula);
  if (current.dataInicio) params.set("mov_inicio", current.dataInicio);
  if (current.dataFim) params.set("mov_fim", current.dataFim);
  if (page > 1) params.set("mov_page", String(page));
  return params.size > 0 ? `${"/dashboard/estoque"}?${params.toString()}` : "/dashboard/estoque";
}

function resolveAulaLabel(row: MovementRow) {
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

  return row.aula_snapshot?.label ?? "Sem vínculo";
}

export default async function EstoquePage({ searchParams }: EstoquePageProps) {
  await requireTecnico();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const monthStart = monthStartIso();
  const pageSize = 30;
  const currentPage = parsePage(params.mov_page);
  const movementFilters = {
    term: (params.mov_q ?? "").trim(),
    tipo: parseMovementType(params.mov_tipo),
    idLab: parseIdTokenFromLookup(params.mov_lab ?? null),
    idItem: parseIdTokenFromLookup(params.mov_item ?? null),
    aula: parseMovementAula(params.mov_aula),
    dataInicio: parseIsoDate(params.mov_inicio),
    dataFim: parseIsoDate(params.mov_fim),
  };

  const [metricResult, movementResult, saldoResult, selectedLabLookup, selectedItemLookup] =
    await Promise.all([
      runSupabaseRpc<EstoqueDashboardMetricRow>(
        supabase,
        "get_estoque_dashboard_metrics",
        { p_month_start: monthStart },
      ),
      runSupabaseRpc<MovementRow>(supabase, "list_movimentacoes_estoque", {
        p_query: movementFilters.term || null,
        p_tipo: movementFilters.tipo,
        p_lab_id: movementFilters.idLab,
        p_item_id: movementFilters.idItem,
        p_aula: movementFilters.aula,
        p_data_inicio: movementFilters.dataInicio,
        p_data_fim: movementFilters.dataFim,
        p_page: currentPage,
        p_page_size: pageSize,
      }),
      supabase
        .from("estoque_item")
        .select(
          "id_estoque, id_item, quantidade_atual, estoque:id_estoque(id_lab, laboratorio:id_lab(nome_lab)), item:id_item(nome_item, unidade_medida, tipo_controle)",
        )
        .order("quantidade_atual", { ascending: false })
        .limit(15),
      movementFilters.idLab
        ? getLaboratorioLookupLabelById(movementFilters.idLab)
        : Promise.resolve(null),
      movementFilters.idItem
        ? getItemLookupLabelById(movementFilters.idItem)
        : Promise.resolve(null),
    ]);

  const metrics = metricResult.data[0] ?? {
    item_count: 0,
    labs_count: 0,
    movimentacoes_mes: 0,
    saldo_total: 0,
  };
  const movementRows = movementResult.data;
  const totalCount = movementRows[0]?.total_count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const saldos = (saldoResult.data ?? []) as SaldoRow[];

  const activeFilterLabels: string[] = [];
  if (movementFilters.term) activeFilterLabels.push(`Busca: ${movementFilters.term}`);
  if (movementFilters.tipo !== "all") {
    activeFilterLabels.push(`Tipo: ${movementTag(movementFilters.tipo, null).label}`);
  }
  if (movementFilters.idLab) {
    activeFilterLabels.push(`Laboratório: ${selectedLabLookup ?? movementFilters.idLab}`);
  }
  if (movementFilters.idItem) {
    activeFilterLabels.push(`Item: ${selectedItemLookup ?? movementFilters.idItem}`);
  }
  if (movementFilters.aula === "with") activeFilterLabels.push("Somente com aula");
  if (movementFilters.aula === "without") activeFilterLabels.push("Somente sem aula");
  if (movementFilters.dataInicio) activeFilterLabels.push(`De: ${movementFilters.dataInicio}`);
  if (movementFilters.dataFim) activeFilterLabels.push(`Até: ${movementFilters.dataFim}`);

  const saldoError = saldoResult.error?.message ?? null;
  const mergedError = params.error ?? metricResult.error ?? movementResult.error ?? saldoError ?? undefined;

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Estoque"
        description="Gestão operacional com histórico auditável, sincronização por aula e consultas mais rápidas."
        createHref="/dashboard/estoque/consulta"
        createLabel="Consultar estoque"
        createIcon="search"
        createVariant="secondary"
        createClassName={subtleBlueButtonClass}
      />
      <FeedbackBanner error={mergedError} message={params.message} />

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Central de estoque</h2>
            <p className="mt-1 text-sm text-[color:var(--color-muted)]">
              Cadastros por categoria, movimentações manuais e consumo sincronizado por aula.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
              Lookup remoto
            </span>
            <span className="rounded-full border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--tone-info-fg)]">
              Histórico preservado
            </span>
          </div>
        </div>
      </Card>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Itens cadastrados"
          value={String(metrics.item_count ?? 0)}
          hint="Catálogo operacional"
          emphasis="violet"
        />
        <MetricCard
          title="Laboratórios com estoque"
          value={String(metrics.labs_count ?? 0)}
          hint="Cobertura ativa"
          emphasis="info"
        />
        <MetricCard
          title="Movimentações no mês"
          value={String(metrics.movimentacoes_mes ?? 0)}
          hint="Entradas, saídas e ajustes"
          emphasis="warning"
        />
        <MetricCard
          title="Saldo consolidado"
          value={formatNumber(Number(metrics.saldo_total ?? 0))}
          hint="Somatório atual"
          emphasis="success"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Registrar movimentação
            </h2>
            <div className="mt-4 grid gap-2 text-xs sm:grid-cols-3">
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] px-3 py-2 text-[color:var(--tone-success-fg)]">
                Entrada: soma no saldo.
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] px-3 py-2 text-[color:var(--tone-danger-fg)]">
                Saída: reduz o saldo.
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] px-3 py-2 text-[color:var(--tone-warning-fg)]">
                Ajuste: exige direção + ou -.
              </div>
            </div>
            <div className="mt-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-xs text-[color:var(--tone-info-fg)]">
              Equipamentos permanecem fora do fluxo de saldo. Para materiais usados em aula, prefira a sincronização na própria aula.
            </div>

            <StockMovementForm
              action={registerMovimentacaoEstoque}
              buttonClassName={subtleBlueButtonClass}
            />
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                Saldo atual em destaque
              </h2>
              <Link
                href="/dashboard/estoque/consulta?all=1"
                className="text-sm text-[color:var(--color-muted)] transition hover:text-[color:var(--color-fg)] hover:underline"
              >
                Ver consulta completa
              </Link>
            </div>

            {saldos.length > 0 ? (
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                      <th className="px-2 py-2 font-medium">Laboratório</th>
                      <th className="px-2 py-2 font-medium">Item</th>
                      <th className="px-2 py-2 font-medium">Tipo</th>
                      <th className="px-2 py-2 font-medium">Quantidade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {saldos.map((saldo) => {
                      const tipo = itemTypeTag(saldo.item?.tipo_controle ?? "C");
                      return (
                        <tr
                          key={`${saldo.id_estoque}-${saldo.id_item}`}
                          className="border-b border-[color:var(--color-border)] last:border-b-0"
                        >
                          <td className="px-2 py-3">{saldo.estoque?.laboratorio?.nome_lab ?? "-"}</td>
                          <td className="px-2 py-3">
                            {saldo.item?.nome_item ?? "-"}
                            <span className="ml-2 text-xs text-[color:var(--color-muted)]">
                              ({saldo.item?.unidade_medida ?? "-"})
                            </span>
                          </td>
                          <td className="px-2 py-3">
                            <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tipo.className}`}>
                              {tipo.label}
                            </span>
                          </td>
                          <td className="px-2 py-3 font-semibold">
                            {formatNumber(Number(saldo.quantidade_atual ?? 0))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-4 text-sm text-[color:var(--color-muted)]">
                Ainda não há saldos registrados.
              </p>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                  Filtros de movimentação
                </h2>
                <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                  Busca e paginação inteiramente no servidor.
                </p>
              </div>
              <Link
                href="/dashboard/estoque"
                className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)] transition hover:border-[color:var(--color-fg)] hover:text-[color:var(--color-fg)]"
              >
                Limpar filtros
              </Link>
            </div>

            <form
              action="/dashboard/estoque"
              method="get"
              className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3"
            >
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Buscar
                </label>
                <Input
                  name="mov_q"
                  defaultValue={movementFilters.term}
                  placeholder="Item, laboratório, aula ou técnico"
                  className="h-11 min-w-0"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Tipo
                </label>
                <select
                  name="mov_tipo"
                  defaultValue={movementFilters.tipo}
                  className="h-11 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
                >
                  <option value="all">Todos os tipos</option>
                  <option value="E">Entrada</option>
                  <option value="S">Saída</option>
                  <option value="A">Ajuste</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Laboratório
                </label>
                <FkAutocomplete
                  name="mov_lab"
                  defaultValue={selectedLabLookup ?? ""}
                  placeholder="Digite o laboratório (nome ou #ID)"
                  lookupEndpoint="/api/lookups/laboratorios"
                  className="h-11 min-w-0"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Item
                </label>
                <FkAutocomplete
                  name="mov_item"
                  defaultValue={selectedItemLookup ?? ""}
                  placeholder="Digite o item (nome ou #ID)"
                  lookupEndpoint="/api/lookups/itens"
                  className="h-11 min-w-0"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Aula
                </label>
                <select
                  name="mov_aula"
                  defaultValue={movementFilters.aula}
                  className="h-11 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
                >
                  <option value="all">Com e sem aula</option>
                  <option value="with">Somente com aula</option>
                  <option value="without">Somente sem aula</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Período
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    name="mov_inicio"
                    type="date"
                    defaultValue={movementFilters.dataInicio ?? ""}
                    className="h-11 min-w-0"
                  />
                  <Input
                    name="mov_fim"
                    type="date"
                    defaultValue={movementFilters.dataFim ?? ""}
                    className="h-11 min-w-0"
                  />
                </div>
              </div>

              <div className="flex items-end md:col-span-2 xl:col-span-3 xl:justify-end">
                <Button
                  type="submit"
                  variant="secondary"
                  className={`w-full md:w-auto md:min-w-[160px] ${subtleBlueButtonClass}`}
                >
                  <Icons.filter aria-hidden="true" className="h-5 w-5" />
                  Aplicar filtros
                </Button>
              </div>
            </form>

            {activeFilterLabels.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-[color:var(--color-border)] pt-3">
                {activeFilterLabels.map((label) => (
                  <span
                    key={label}
                    className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-2 py-0.5 text-[11px] text-[color:var(--color-muted)]"
                  >
                    {label}
                  </span>
                ))}
              </div>
            ) : null}
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                Movimentações recentes
              </h2>
              <span className="text-sm text-[color:var(--color-muted)]">
                {totalCount} registro(s)
              </span>
            </div>

            {movementRows.length > 0 ? (
              <div className="mt-4 space-y-3">
                {movementRows.map((mov) => {
                  const movement = movementTag(
                    mov.tipo_movimentacao,
                    mov.direcao_ajuste,
                  );
                  const origin = originTag(mov.origem_movimentacao);
                  const tipo = itemTypeTag(mov.tipo_controle);

                  return (
                    <article
                      key={mov.id_movimentacao}
                      className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                            {mov.nome_item}
                            <span className="ml-2 text-xs text-[color:var(--color-muted)]">
                              ({mov.unidade_medida})
                            </span>
                          </p>
                          <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                            {mov.nome_lab ?? "-"} | {formatDateTime(mov.data_movimentacao)} | {mov.tecnico_nome ?? "-"}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tipo.className}`}>
                            {tipo.label}
                          </span>
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${origin.className}`}>
                            {origin.label}
                          </span>
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${movement.className}`}>
                            {movement.label}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                        <p className="font-semibold text-[color:var(--color-fg)]">
                          Qtd.: {formatNumber(Number(mov.qtd_movimentacao ?? 0))}
                        </p>
                        <p className="text-[color:var(--color-muted)]">
                          Aula: {mov.id_aula ? resolveAulaLabel(mov) : mov.aula_snapshot?.label ?? "Sem vínculo"}
                          {mov.aula_data ? ` | ${formatDate(mov.aula_data)} ${mov.aula_inicio?.slice(0, 5) ?? ""}` : ""}
                        </p>
                      </div>

                      {mov.observacao ? (
                        <p className="mt-2 whitespace-pre-wrap text-xs text-[color:var(--color-muted)]">
                          Obs.: {mov.observacao}
                        </p>
                      ) : null}
                    </article>
                  );
                })}

                {totalPages > 1 ? (
                  <div className="flex flex-col gap-2 border-t border-[color:var(--color-border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-[color:var(--color-muted)]">
                      Página <strong className="text-[color:var(--color-fg)]">{currentPage}</strong> de{" "}
                      <strong className="text-[color:var(--color-fg)]">{totalPages}</strong>
                    </p>
                    <div className="flex gap-2">
                      <Link
                        href={pageHref(Math.max(1, currentPage - 1), movementFilters)}
                        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] ${
                          currentPage === 1
                            ? "pointer-events-none border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-muted)] opacity-60"
                            : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)]"
                        }`}
                      >
                        <Icons.arrowLeft aria-hidden="true" className="h-4 w-4" />
                        Anterior
                      </Link>
                      <Link
                        href={pageHref(Math.min(totalPages, currentPage + 1), movementFilters)}
                        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] ${
                          currentPage === totalPages
                            ? "pointer-events-none border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-muted)] opacity-60"
                            : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)]"
                        }`}
                      >
                        Próxima
                        <Icons.arrowLeft aria-hidden="true" className="h-4 w-4 rotate-180" />
                      </Link>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="mt-4 text-sm text-[color:var(--color-muted)]">
                Nenhuma movimentação encontrada para os filtros atuais.
              </p>
            )}
          </Card>
        </div>
      </section>
    </div>
  );
}
