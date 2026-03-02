import Link from "next/link";

import { AreaSparkline } from "@/components/charts/area-sparkline";
import { BarSparkline } from "@/components/charts/bar-sparkline";
import { ActivityItem } from "@/components/dashboard/ActivityItem";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { dashboardNavItems } from "@/components/layout/dashboard-nav";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { requireTecnico } from "@/lib/auth";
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
  "border-sky-500/35 bg-gradient-to-br from-sky-500/12 to-[color:var(--color-surface)]",
  "border-violet-500/35 bg-gradient-to-br from-violet-500/12 to-[color:var(--color-surface)]",
  "border-emerald-500/35 bg-gradient-to-br from-emerald-500/12 to-[color:var(--color-surface)]",
  "border-amber-500/35 bg-gradient-to-br from-amber-500/12 to-[color:var(--color-surface)]",
] as const;

const MOV_DAILY_SAMPLE_LIMIT = 2500;

interface DashboardAulaView {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  fim_aula: string;
  turma: TurmaLabelInput | null;
  laboratorio: { id_lab?: number | null; nome_lab?: string | null } | null;
}

function monthStartIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

function monthEndIso() {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`;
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
    aulasFuturasCount,
    aulasHojeCount,
    aulasPassadasCount,
    aulasProximasResult,
    aulasRecentesResult,
    labsCount,
    labsResult,
    itensEstoqueCount,
    movimentacoesMesCount,
    aulasMesResult,
    movimentacoesMesResult,
  ] = await Promise.all([
    supabase.from("curso").select("id_curso", { count: "exact", head: true }),
    supabase
      .from("disciplina")
      .select("id_disciplina", { count: "exact", head: true }),
    supabase.from("turma").select("id_turma", { count: "exact", head: true }),
    supabase
      .from("aula")
      .select("id_aula", { count: "exact", head: true })
      .gt("data_aula", today),
    supabase
      .from("aula")
      .select("id_aula", { count: "exact", head: true })
      .eq("data_aula", today),
    supabase
      .from("aula")
      .select("id_aula", { count: "exact", head: true })
      .lt("data_aula", today),
    supabase
      .from("aula")
      .select(
        "id_aula, data_aula, inicio_aula, fim_aula, turma:id_turma(id_turma,codigo_turma,ano,semestre_letivo,turno,disciplina:id_disciplina(nome),turma_professor(professor:id_prof(nome))), laboratorio:id_lab(id_lab,nome_lab)",
      )
      .gte("data_aula", today)
      .order("data_aula")
      .order("inicio_aula")
      .limit(6),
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
    supabase.from("item_estoque").select("id_item", { count: "exact", head: true }),
    supabase
      .from("movimentacao_estoque")
      .select("id_movimentacao", { count: "exact", head: true })
      .gte("data_movimentacao", `${monthStart}T00:00:00`),
    supabase.from("aula").select("data_aula").gte("data_aula", monthStart).lt("data_aula", monthEnd),
    supabase
      .from("movimentacao_estoque")
      .select("data_movimentacao, tipo_movimentacao, qtd_movimentacao")
      .gte("data_movimentacao", `${monthStart}T00:00:00`)
      .lt("data_movimentacao", `${monthEnd}T00:00:00`)
      .limit(MOV_DAILY_SAMPLE_LIMIT),
  ]);

  const aulasProximas = (aulasProximasResult.data ?? []) as DashboardAulaView[];
  const aulasRecentes = (aulasRecentesResult.data ?? []) as DashboardAulaView[];
  const labs = labsResult.data ?? [];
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

  const aulasHojeTotal = aulasHojeCount.count ?? 0;
  const aulasFuturasTotal = aulasFuturasCount.count ?? 0;
  const aulasPassadasTotal = aulasPassadasCount.count ?? 0;

  const aulasMes = aulasMesResult.data ?? [];
  const monthParts = monthStart.split("-").map(Number);
  const monthYear = monthParts[0] ?? new Date().getFullYear();
  const monthMonth = monthParts[1] ?? new Date().getMonth() + 1;
  const daysInMonth = new Date(monthYear, monthMonth, 0).getDate();

  const aulasByDay = Array.from({ length: daysInMonth }, () => 0);
  aulasMes.forEach((row) => {
    const day = Number(row.data_aula.slice(8, 10));
    if (day >= 1 && day <= daysInMonth) {
      aulasByDay[day - 1] += 1;
    }
  });

  const aulasDailyChart = aulasByDay.map((value, idx) => ({
    value,
    title: `Dia ${idx + 1}: ${value} aula(s)`,
  }));

  const aulasByWeekday = Array.from({ length: 7 }, () => 0);
  aulasMes.forEach((row) => {
    const jsDay = new Date(`${row.data_aula}T00:00:00`).getDay();
    const idx = (jsDay + 6) % 7; // Monday=0 ... Sunday=6
    aulasByWeekday[idx] += 1;
  });

  const weekdayLabels = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"] as const;
  const aulasWeekdayChart = weekdayLabels.map((label, idx) => ({
    label,
    value: aulasByWeekday[idx] ?? 0,
    tone: idx >= 5 ? ("warning" as const) : ("info" as const),
    title: `${label}: ${aulasByWeekday[idx] ?? 0} aulas`,
  }));

  const movRows = movimentacoesMesResult.data ?? [];
  const movByDay = Array.from({ length: daysInMonth }, () => 0);
  const movCounts = { E: 0, S: 0, A: 0 } as Record<"E" | "S" | "A", number>;
  const movQty = { E: 0, S: 0, A: 0 } as Record<"E" | "S" | "A", number>;
  movRows.forEach((row) => {
    const tipo = row.tipo_movimentacao as "E" | "S" | "A";
    const dateIso = String((row as { data_movimentacao?: string }).data_movimentacao ?? "").slice(0, 10);
    const day = dateIso ? Number(dateIso.slice(8, 10)) : NaN;
    if (day >= 1 && day <= daysInMonth) {
      movByDay[day - 1] += 1;
    }
    if (!movCounts[tipo]) {
      movCounts[tipo] = 0;
    }
    movCounts[tipo] += 1;
    movQty[tipo] += Number(row.qtd_movimentacao ?? 0);
  });

  const movDailyChart = movByDay.map((value, idx) => ({
    value,
    title: `Dia ${idx + 1}: ${value} movimentação(ões)`,
  }));
  const movTotalCount = movimentacoesMesCount.count ?? 0;
  const movSampled = movTotalCount > MOV_DAILY_SAMPLE_LIMIT;

  const movimentacoesChart = [
    {
      label: "Ent",
      value: movCounts.E,
      tone: "success" as const,
      title: `Entradas: ${movCounts.E} | Qtd.: ${movQty.E.toFixed(2)}`,
    },
    {
      label: "Sai",
      value: movCounts.S,
      tone: "danger" as const,
      title: `Saídas: ${movCounts.S} | Qtd.: ${movQty.S.toFixed(2)}`,
    },
    {
      label: "Aju",
      value: movCounts.A,
      tone: "warning" as const,
      title: `Ajustes: ${movCounts.A} | Qtd.: ${movQty.A.toFixed(2)}`,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <Card className="overflow-hidden border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-0 shadow-[var(--shadow-soft)]">
        <div className="relative overflow-hidden bg-gradient-to-br from-[color:var(--tone-info-bg)] via-[color:var(--color-surface)] to-[color:var(--tone-success-bg)] px-6 py-7 text-[color:var(--color-fg)] sm:px-8">
          <div className="pointer-events-none absolute -left-24 top-0 h-56 w-56 rounded-full bg-sky-500/12 blur-3xl" />
          <div className="pointer-events-none absolute -right-14 top-8 h-52 w-52 rounded-full bg-emerald-500/12 blur-3xl" />
          <div className="relative">
            <p className="text-xs uppercase tracking-[0.24em] text-[color:var(--color-muted)]">
              Painel ClassOps
            </p>
            <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
              <h1 className="max-w-3xl text-3xl font-semibold leading-tight md:text-4xl">
                Olá, {tecnico.nome_tec}. Acompanhe aulas e estoque com mais clareza.
              </h1>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm text-[color:var(--color-fg)] shadow-[var(--shadow-soft)]">
                {new Intl.DateTimeFormat("pt-BR", { dateStyle: "full" }).format(new Date())}
              </div>
            </div>
            <p className="mt-3 max-w-2xl text-sm text-[color:var(--color-muted)]">
              Visão rápida do calendário acadêmico e da movimentação de materiais em
              laboratório.
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Aulas hoje</p>
                <p className="mt-2 text-2xl font-semibold">{aulasHojeTotal}</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--tone-info-fg)]">Próximas</p>
                <p className="mt-2 text-2xl font-semibold text-[color:var(--tone-info-fg)]">{aulasFuturasTotal}</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] px-4 py-3">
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
                Itens em estoque: <strong>{itensEstoqueCount.count ?? 0}</strong>
              </p>
              <p className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] px-3 py-2 text-[color:var(--tone-success-fg)]">
                <Icons.chart aria-hidden="true" className="h-4 w-4" />
                Movimentações no mês: <strong>{movimentacoesMesCount.count ?? 0}</strong>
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
                Aulas no mês: <strong>{aulasMes.length}</strong>
              </p>
              <p className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] px-3 py-2 text-[color:var(--tone-success-fg)]">
                <Icons.chart aria-hidden="true" className="h-4 w-4" />
                Movimentações no mês: <strong>{movimentacoesMesCount.count ?? 0}</strong>
              </p>
            </>
          )}
        </div>
      </Card>

      {params.message ? (
        <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10 px-4 py-3 text-sm text-[color:var(--color-success)]">
          {params.message}
        </div>
      ) : null}
      {params.error ? (
        <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger)]/10 px-4 py-3 text-sm text-[color:var(--color-danger)]">
          {params.error}
        </div>
      ) : null}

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
              value={String(itensEstoqueCount.count ?? 0)}
              hint="Catálogo de materiais"
              emphasis="violet"
            />
            <MetricCard
              title="Movimentações no mês"
              value={String(movimentacoesMesCount.count ?? 0)}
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
            value={String(movimentacoesMesCount.count ?? 0)}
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
            <span className="text-sm text-[color:var(--color-muted)]">{aulasMes.length} aulas</span>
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
            {movSampled ? ` Gráfico diário: amostra de até ${MOV_DAILY_SAMPLE_LIMIT} registros.` : ""}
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
              <strong>{itensEstoqueCount.count ?? 0}</strong>
            </p>
            <p className="rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] px-3 py-2 text-[color:var(--tone-success-fg)]">
              Movimentações no mês:{" "}
              <strong>{movimentacoesMesCount.count ?? 0}</strong>
            </p>
            <p className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-2 text-[color:var(--color-muted)]">
              Acesse o módulo de estoque para registrar entradas, saídas e ajustes.
            </p>
          </div>
        </Card>
      </section>
    </div>
  );
}
