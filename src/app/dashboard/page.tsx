import Link from "next/link";

import { AreaSparkline } from "@/components/charts/area-sparkline";
import { BarSparkline } from "@/components/charts/bar-sparkline";
import { ActivityItem } from "@/components/dashboard/ActivityItem";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { dashboardNavItems } from "@/components/layout/dashboard-nav";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { requireTecnico } from "@/lib/auth";
import { runSupabaseRpc } from "@/lib/supabase/rpc";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  buildTurmaBaseLabel,
  buildTurmaLabelMap,
  type TurmaLabelInput,
} from "@/lib/turma-label";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface DashboardPageProps {
  searchParams: SearchParams;
}

const quickCardStyles = [
  "border-l-4 border-l-[color:var(--tone-info-border)] bg-[color:var(--color-surface)]",
  "border-l-4 border-l-[color:var(--tone-violet-border)] bg-[color:var(--color-surface)]",
  "border-l-4 border-l-[color:var(--tone-success-border)] bg-[color:var(--color-surface)]",
  "border-l-4 border-l-[color:var(--tone-warning-border)] bg-[color:var(--color-surface)]",
] as const;


interface DashboardAulaView {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  fim_aula: string;
  turma: TurmaLabelInput | null;
  laboratorio: { id_lab?: number | null; nome_lab?: string | null } | null;
}

type DashboardAulaSnapshotRow = {
  aulas_hoje_count: number;
  aulas_futuras_count: number;
  aulas_mes_count: number;
  id_aula: number | null;
  data_aula: string | null;
  inicio_aula: string | null;
  fim_aula: string | null;
  id_turma: number | null;
  codigo_turma: string | null;
  ano: number | null;
  semestre_letivo: number | null;
  turno: string | null;
  disciplina_nome: string | null;
  professor_nome: string | null;
  id_lab: number | null;
  nome_lab: string | null;
};

type DashboardStockMetricRow = {
  item_count: number;
  labs_count: number;
  movimentacoes_mes: number;
  saldo_total: number | string;
};

type DashboardAulaDailyRow = {
  day_date: string;
  aulas_count: number;
};

type DashboardMovDailyRow = {
  day_date: string;
  movimentacoes_count: number;
};

type DashboardMovSummaryRow = {
  total_count: number;
  entradas_count: number;
  saidas_count: number;
  ajustes_count: number;
  entradas_qtd: number | string;
  saidas_qtd: number | string;
  ajustes_qtd: number | string;
};

function monthStartIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

function monthEndIso() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`;
}

function formatMetricNumber(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(value);
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const params = await searchParams;
  const session = await requireTecnico();
  const { tecnico } = session;
  const isAdmin = tecnico.is_admin;
  const supabase = await createSupabaseServerClient();
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = monthStartIso();
  const monthEnd = monthEndIso();
  const moduleNavItems = (isAdmin
    ? dashboardNavItems
    : dashboardNavItems.filter((item) => item.href !== "/dashboard/tecnicos")
  ).filter((item) => item.href !== "/dashboard");

  const [
    cursosCount,
    disciplinasCount,
    turmasCount,
    aulasPassadasCount,
    aulasRecentesResult,
    labsCount,
    labsResult,
    dashboardSnapshotResult,
    estoqueMetricsResult,
    aulasDailyResult,
    movimentacoesDailyResult,
    movimentacoesSummaryResult,
  ] = await Promise.all([
    supabase.from("curso").select("id_curso", { count: "exact", head: true }),
    supabase
      .from("disciplina")
      .select("id_disciplina", { count: "exact", head: true }),
    supabase.from("turma").select("id_turma", { count: "exact", head: true }),
    supabase
      .from("aula")
      .select("id_aula", { count: "exact", head: true })
      .lt("data_aula", today),
    supabase
      .from("aula")
      .select(
        "id_aula, data_aula, inicio_aula, fim_aula, turma:id_turma(id_turma,codigo_turma,ano,semestre_letivo,turno,disciplina:id_disciplina(nome),turma_professor(professor:id_prof(nome))), laboratorio:id_lab(id_lab,nome_lab)",
      )
      .lt("data_aula", today)
      .order("data_aula", { ascending: false })
      .order("inicio_aula", { ascending: false })
      .limit(6),
    supabase.from("laboratorio").select("id_lab", { count: "exact", head: true }),
    supabase
      .from("laboratorio")
      .select("id_lab, nome_lab, local_lab, tecnico:id_tec_responsavel(nome_tec)")
      .order("nome_lab")
      .limit(5),
    runSupabaseRpc<DashboardAulaSnapshotRow>(
      supabase,
      "get_dashboard_aulas_snapshot",
      {
        p_today: today,
        p_month_start: monthStart,
        p_month_end: monthEnd,
        p_limit: 6,
      },
    ),
    runSupabaseRpc<DashboardStockMetricRow>(
      supabase,
      "get_estoque_dashboard_metrics",
      { p_month_start: monthStart },
    ),
    runSupabaseRpc<DashboardAulaDailyRow>(
      supabase,
      "get_dashboard_aulas_daily_counts",
      { p_month_start: monthStart, p_month_end: monthEnd },
    ),
    runSupabaseRpc<DashboardMovDailyRow>(
      supabase,
      "get_dashboard_movimentacao_daily_counts",
      { p_month_start: monthStart, p_month_end: monthEnd },
    ),
    runSupabaseRpc<DashboardMovSummaryRow>(
      supabase,
      "get_dashboard_movimentacao_summary",
      { p_month_start: monthStart, p_month_end: monthEnd },
    ),
  ]);

  const snapshotRows = dashboardSnapshotResult.data;
  const snapshotMetrics = snapshotRows[0] ?? {
    aulas_hoje_count: 0,
    aulas_futuras_count: 0,
    aulas_mes_count: 0,
  };
  const aulasProximas = snapshotRows
    .filter((row) => row.id_aula && row.data_aula && row.inicio_aula && row.fim_aula)
    .map(
      (row) =>
        ({
          id_aula: row.id_aula as number,
          data_aula: row.data_aula as string,
          inicio_aula: row.inicio_aula as string,
          fim_aula: row.fim_aula as string,
          turma: row.id_turma
            ? {
                id_turma: row.id_turma,
                codigo_turma: row.codigo_turma,
                ano: row.ano,
                semestre_letivo: row.semestre_letivo,
                turno: row.turno,
                disciplina: { nome: row.disciplina_nome },
                turma_professor: row.professor_nome
                  ? [{ professor: { nome: row.professor_nome } }]
                  : null,
              }
            : null,
          laboratorio: row.id_lab
            ? { id_lab: row.id_lab, nome_lab: row.nome_lab }
            : null,
        }) satisfies DashboardAulaView,
    );
  const aulasRecentes = (aulasRecentesResult.data ?? []) as DashboardAulaView[];
  const labs = labsResult.data ?? [];
  const estoqueMetrics = estoqueMetricsResult.data[0] ?? {
    item_count: 0,
    labs_count: 0,
    movimentacoes_mes: 0,
    saldo_total: 0,
  };
  const movimentacoesSummary = movimentacoesSummaryResult.data[0] ?? {
    total_count: 0,
    entradas_count: 0,
    saidas_count: 0,
    ajustes_count: 0,
    entradas_qtd: 0,
    saidas_qtd: 0,
    ajustes_qtd: 0,
  };
  const turmasDashboard = Array.from(
    new Map(
      [...aulasProximas, ...aulasRecentes]
        .map((aula) => aula.turma)
        .filter((turma): turma is TurmaLabelInput => Boolean(turma))
        .map((turma) => [turma.id_turma, turma] as const),
    ).values(),
  );
  const turmaDashboardLabels = buildTurmaLabelMap(turmasDashboard);

  function resolveTurmaDashboardLabel(turma: DashboardAulaView["turma"]) {
    if (!turma) {
      return "Turma";
    }
    return turmaDashboardLabels.get(turma.id_turma) ?? buildTurmaBaseLabel(turma);
  }

  function formatDashboardAulaMeta(aula: DashboardAulaView) {
    const dateLabel = new Intl.DateTimeFormat("pt-BR").format(
      new Date(`${aula.data_aula}T00:00:00`),
    );
    const labName = aula.laboratorio?.nome_lab?.trim() || "Laboratório";
    return `${dateLabel} ${aula.inicio_aula.slice(0, 5)}-${aula.fim_aula.slice(0, 5)} | ${labName}`;
  }

  const aulasHojeTotal = snapshotMetrics.aulas_hoje_count ?? 0;
  const aulasFuturasTotal = snapshotMetrics.aulas_futuras_count ?? 0;
  const aulasMesTotal = snapshotMetrics.aulas_mes_count ?? 0;
  const itensEstoqueTotal = Number(estoqueMetrics.item_count ?? 0);
  const movimentacoesMesTotal = Number(estoqueMetrics.movimentacoes_mes ?? 0);
  const saldoEstoqueTotal = Number(estoqueMetrics.saldo_total ?? 0);
  const aulasPassadasTotal = aulasPassadasCount.count ?? 0;

  const monthParts = monthStart.split("-").map(Number);
  const monthYear = monthParts[0] ?? new Date().getFullYear();
  const monthMonth = monthParts[1] ?? new Date().getMonth() + 1;
  const daysInMonth = new Date(monthYear, monthMonth, 0).getDate();

  const aulasByDay = Array.from({ length: daysInMonth }, () => 0);
  (aulasDailyResult.data ?? []).forEach((row) => {
    const day = Number(String(row.day_date).slice(8, 10));
    if (day >= 1 && day <= daysInMonth) {
      aulasByDay[day - 1] = Number(row.aulas_count ?? 0);
    }
  });

  const aulasDailyChart = aulasByDay.map((value, idx) => ({
    value,
    title: `Dia ${idx + 1}: ${value} aula(s)`,
  }));

  const aulasByWeekday = Array.from({ length: 7 }, () => 0);
  (aulasDailyResult.data ?? []).forEach((row) => {
    const jsDay = new Date(`${row.day_date}T00:00:00`).getDay();
    const idx = (jsDay + 6) % 7; // Monday=0 ... Sunday=6
    aulasByWeekday[idx] += Number(row.aulas_count ?? 0);
  });

  const weekdayLabels = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"] as const;
  const aulasWeekdayChart = weekdayLabels.map((label, idx) => ({
    label,
    value: aulasByWeekday[idx] ?? 0,
    tone: idx >= 5 ? ("warning" as const) : ("info" as const),
    title: `${label}: ${aulasByWeekday[idx] ?? 0} aulas`,
  }));

  const movByDay = Array.from({ length: daysInMonth }, () => 0);
  (movimentacoesDailyResult.data ?? []).forEach((row) => {
    const day = Number(String(row.day_date).slice(8, 10));
    if (day >= 1 && day <= daysInMonth) {
      movByDay[day - 1] = Number(row.movimentacoes_count ?? 0);
    }
  });

  const movDailyChart = movByDay.map((value, idx) => ({
    value,
    title: `Dia ${idx + 1}: ${value} movimentação(ões)`,
  }));
  const movTotalCount = Number(movimentacoesSummary.total_count ?? movimentacoesMesTotal);
  const movCounts = {
    E: Number(movimentacoesSummary.entradas_count ?? 0),
    S: Number(movimentacoesSummary.saidas_count ?? 0),
    A: Number(movimentacoesSummary.ajustes_count ?? 0),
  } as const;
  const movQty = {
    E: Number(movimentacoesSummary.entradas_qtd ?? 0),
    S: Number(movimentacoesSummary.saidas_qtd ?? 0),
    A: Number(movimentacoesSummary.ajustes_qtd ?? 0),
  } as const;

  const movimentacoesChart = [
    {
      label: "Ent",
      value: Number(movimentacoesSummary.entradas_count ?? 0),
      tone: "success" as const,
      title: `Entradas: ${Number(movimentacoesSummary.entradas_count ?? 0)} | Qtd.: ${Number(movimentacoesSummary.entradas_qtd ?? 0).toFixed(2)}`,
    },
    {
      label: "Sai",
      value: Number(movimentacoesSummary.saidas_count ?? 0),
      tone: "danger" as const,
      title: `Saídas: ${movCounts.S} | Qtd.: ${movQty.S.toFixed(2)}`,
    },
    {
      label: "Aju",
      value: Number(movimentacoesSummary.ajustes_count ?? 0),
      tone: "warning" as const,
      title: `Ajustes: ${Number(movimentacoesSummary.ajustes_count ?? 0)} | Qtd.: ${Number(movimentacoesSummary.ajustes_qtd ?? 0).toFixed(2)}`,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <Card className="overflow-hidden p-0">
        <div className="px-6 py-7 text-[color:var(--color-fg)] sm:px-8">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-[color:var(--color-muted)]">
              Painel operacional
            </p>
            <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
              <h1 className="max-w-3xl text-3xl font-semibold leading-tight md:text-4xl">
                Olá, {tecnico.nome_tec}. Acompanhe aulas e estoque com mais clareza.
              </h1>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-sm text-[color:var(--color-fg)]">
                {new Intl.DateTimeFormat("pt-BR", { dateStyle: "full" }).format(new Date())}
              </div>
            </div>
            <p className="mt-3 max-w-2xl text-sm text-[color:var(--color-muted)]">
              Visão rápida do calendário acadêmico e da movimentação de materiais em
              laboratório.
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Aulas hoje</p>
                <p className="mt-2 text-2xl font-semibold">{aulasHojeTotal}</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--color-surface-muted)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--tone-info-fg)]">Próximas</p>
                <p className="mt-2 text-2xl font-semibold text-[color:var(--tone-info-fg)]">{aulasFuturasTotal}</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-warning-border)] bg-[color:var(--color-surface-muted)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--tone-warning-fg)]">Concluídas</p>
                <p className="mt-2 text-2xl font-semibold text-[color:var(--tone-warning-fg)]">{aulasPassadasTotal}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-3 border-t border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-6 py-4 text-sm sm:grid-cols-3 sm:px-8">
          {isAdmin ? (
            <>
              <p className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-[color:var(--tone-info-fg)]">
                <Icons.book aria-hidden="true" className="h-4 w-4" />
                Cursos ativos: <strong>{cursosCount.count ?? 0}</strong>
              </p>
              <p className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-violet-border)] bg-[color:var(--tone-violet-bg)] px-3 py-2 text-[color:var(--tone-violet-fg)]">
                <Icons.box aria-hidden="true" className="h-4 w-4" />
                Itens em estoque: <strong>{itensEstoqueTotal}</strong>
              </p>
              <p className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] px-3 py-2 text-[color:var(--tone-success-fg)]">
                <Icons.chart aria-hidden="true" className="h-4 w-4" />
                Movimentações no mês: <strong>{movimentacoesMesTotal}</strong>
              </p>
            </>
          ) : (
            <>
              <p className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-[color:var(--tone-info-fg)]">
                <Icons.flask aria-hidden="true" className="h-4 w-4" />
                Seus laboratórios: <strong>{labsCount.count ?? 0}</strong>
              </p>
              <p className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-violet-border)] bg-[color:var(--tone-violet-bg)] px-3 py-2 text-[color:var(--tone-violet-fg)]">
                <Icons.calendar aria-hidden="true" className="h-4 w-4" />
                Aulas no mês: <strong>{aulasMesTotal}</strong>
              </p>
              <p className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] px-3 py-2 text-[color:var(--tone-success-fg)]">
                <Icons.chart aria-hidden="true" className="h-4 w-4" />
                Movimentações no mês: <strong>{movimentacoesMesTotal}</strong>
              </p>
            </>
          )}
        </div>
      </Card>

      <FeedbackBanner error={params.error} message={params.message} />

      {isAdmin ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              title="Cursos"
              value={String(cursosCount.count ?? 0)}
              hint="Base acadêmica"
              emphasis="info"
            />
            <MetricCard
              title="Disciplinas"
              value={String(disciplinasCount.count ?? 0)}
              hint="Conteúdo cadastrado"
              emphasis="violet"
            />
            <MetricCard
              title="Turmas"
              value={String(turmasCount.count ?? 0)}
              hint="Operação ativa"
              emphasis="warning"
            />
            <MetricCard
              title="Aulas futuras"
              value={String(aulasFuturasTotal)}
              hint="A partir de amanhã"
              emphasis="success"
            />
          </section>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              title="Aulas hoje"
              value={String(aulasHojeTotal)}
              hint="Agenda do dia"
              emphasis="info"
            />
            <MetricCard
              title="Aulas concluídas"
              value={String(aulasPassadasTotal)}
              hint="Histórico"
              emphasis="warning"
            />
            <MetricCard
              title="Itens em estoque"
              value={String(itensEstoqueTotal)}
              hint="Catálogo de materiais"
              emphasis="violet"
            />
            <MetricCard
              title="Movimentações no mês"
              value={String(movimentacoesMesTotal)}
              hint="Entradas, saídas e ajustes"
              emphasis="success"
            />
          </section>
        </>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title="Laboratórios"
            value={String(labsCount.count ?? 0)}
            hint="Acesso individual"
            emphasis="info"
          />
          <MetricCard
            title="Aulas futuras"
            value={String(aulasFuturasTotal)}
            hint="Próximas reservas"
            emphasis="success"
          />
          <MetricCard
            title="Aulas hoje"
            value={String(aulasHojeTotal)}
            hint="Agenda do dia"
            emphasis="violet"
          />
          <MetricCard
            title="Movimentações no mês"
            value={String(movimentacoesMesTotal)}
            hint="Controle de materiais"
            emphasis="warning"
          />
        </section>
      )}

      <section className="grid items-stretch gap-6 xl:grid-cols-2">
        <Card className="h-full p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Agenda do mês</h2>
              <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                Volume diário e distribuição por dia da semana (mês atual).
              </p>
            </div>
            <span className="text-sm text-[color:var(--color-muted)]">{aulasMesTotal} aulas</span>
          </div>
          <div className="mt-4 space-y-3">
            <AreaSparkline
              data={aulasDailyChart}
              height={96}
              strokeClassName="text-[color:var(--tone-info-fg)]"
              fillClassName="text-[color:var(--tone-info-bg)]"
              ariaLabel="Aulas por dia no mês"
            />
            <BarSparkline data={aulasWeekdayChart} height={96} />
          </div>
        </Card>

        <Card className="h-full p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Estoque do mês</h2>
              <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                Volume diário e movimentações por tipo (entradas/saídas/ajustes).
              </p>
            </div>
            <span className="text-sm text-[color:var(--color-muted)]">
              {movTotalCount} mov.
            </span>
          </div>
          <div className="mt-4 space-y-3">
            <AreaSparkline
              data={movDailyChart}
              height={96}
              strokeClassName="text-[color:var(--tone-success-fg)]"
              fillClassName="text-[color:var(--tone-success-bg)]"
              ariaLabel="Movimentações por dia no mês"
            />
            <BarSparkline data={movimentacoesChart} height={96} />
          </div>
          <p className="mt-3 text-xs text-[color:var(--color-muted)]">
            Observação: quantidades no tooltip consideram somatório do mês.
            Os totais e gráficos já chegam agregados do banco para reduzir payload.
          </p>
        </Card>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {moduleNavItems.map((item, index) => {
            const NavIcon = Icons[item.icon];

            return (
              <Link key={item.href} href={item.href}>
              <Card
                className={`h-full p-5 transition hover:-translate-y-0.5 ${quickCardStyles[index % quickCardStyles.length]}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-muted)]">
                      {item.tag}
                    </p>
                    <p className="mt-2 text-lg font-semibold text-[color:var(--color-fg)]">
                      {item.label}
                    </p>
                    <p className="mt-1 text-sm text-[color:var(--color-muted)]">Acessar módulo</p>
                  </div>
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-lg)] border border-white/10 bg-white/5 text-[color:var(--color-fg)]">
                    <NavIcon aria-hidden="true" className="h-5 w-5" />
                  </span>
                </div>
              </Card>
            </Link>
            );
          })}
      </section>

      <section className="grid items-stretch gap-6 xl:grid-cols-2">
        <Card className="h-full p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Próximas aulas</h2>
            <Link
              href="/dashboard/aulas"
              className="text-sm text-[color:var(--tone-info-fg)] transition hover:text-[color:var(--color-fg)] hover:underline"
            >
              Ver agenda
            </Link>
          </div>
          <div className="mt-5 space-y-3">
            {aulasProximas.length > 0 ? (
              aulasProximas.map((aula) => (
                <ActivityItem
                  key={aula.id_aula}
                  tone="future"
                  badgeLabel="Próxima"
                  title={resolveTurmaDashboardLabel(aula.turma)}
                  meta={formatDashboardAulaMeta(aula)}
                />
              ))
            ) : (
              <p className="text-sm text-[color:var(--color-muted)]">
                Nenhuma aula futura cadastrada.
              </p>
            )}
          </div>
        </Card>

        <Card className="h-full p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Aulas concluídas
            </h2>
            <Link
              href="/dashboard/aulas"
              className="text-sm text-[color:var(--tone-warning-fg)] transition hover:text-[color:var(--color-fg)] hover:underline"
            >
              Ver histórico
            </Link>
          </div>
          <div className="mt-5 space-y-3">
            {aulasRecentes.length > 0 ? (
              aulasRecentes.map((aula) => (
                <ActivityItem
                  key={aula.id_aula}
                  tone="past"
                  badgeLabel="Concluída"
                  title={resolveTurmaDashboardLabel(aula.turma)}
                  meta={formatDashboardAulaMeta(aula)}
                />
              ))
            ) : (
              <p className="text-sm text-[color:var(--color-muted)]">
                Ainda não há aulas concluídas.
              </p>
            )}
          </div>
        </Card>
      </section>

      <section className="grid items-stretch gap-6 xl:grid-cols-2">
        <Card className="h-full p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Laboratórios em destaque
            </h2>
            <Link
              href="/dashboard/laboratorios"
              className="text-sm text-[color:var(--color-muted)] hover:underline"
            >
              Ver todos
            </Link>
          </div>
          <div className="mt-5 space-y-3">
            {labs.length > 0 ? (
              labs.map((lab, index) => (
                <div
                  key={lab.id_lab}
                  className={`rounded-[var(--radius-lg)] border px-4 py-3 ${
                    quickCardStyles[index % quickCardStyles.length]
                  }`}
                >
                  <p className="text-sm font-medium text-[color:var(--color-fg)]">{lab.nome_lab}</p>
                  <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                    {lab.local_lab ?? "Local não informado"} | Responsável:{" "}
                    {lab.tecnico?.nome_tec ?? "Não definido"}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-sm text-[color:var(--color-muted)]">Nenhum laboratório cadastrado.</p>
            )}
          </div>
        </Card>

        <Card className="h-full p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Resumo de estoque</h2>
            <Link
              href="/dashboard/estoque"
              className="text-sm text-[color:var(--color-muted)] hover:underline"
            >
              Gerenciar estoque
            </Link>
          </div>
          <div className="mt-5 space-y-3 text-sm">
            <p className="rounded-[var(--radius-lg)] border border-[color:var(--tone-violet-border)] bg-[color:var(--tone-violet-bg)] px-3 py-2 text-[color:var(--tone-violet-fg)]">
              Itens cadastrados:{" "}
              <strong>{itensEstoqueTotal}</strong>
            </p>
            <p className="rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] px-3 py-2 text-[color:var(--tone-success-fg)]">
              Movimentações no mês:{" "}
              <strong>{movimentacoesMesTotal}</strong>
            </p>
            <p className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-[color:var(--tone-info-fg)]">
              Saldo consolidado:{" "}
              <strong>{formatMetricNumber(saldoEstoqueTotal)}</strong>
            </p>
            <p className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-2 text-[color:var(--color-muted)]">
              Acesse o módulo de estoque para registrar entradas, saídas, ajustes e sincronizações de aula com histórico preservado.
            </p>
          </div>
        </Card>
      </section>
    </div>
  );
}
