import Link from "next/link";

import { ActivityItem } from "@/components/dashboard/ActivityItem";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { dashboardNavItems } from "@/components/layout/dashboard-nav";
import { Card } from "@/components/ui/card";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface DashboardPageProps {
  searchParams: SearchParams;
}

const quickCardStyles = [
  "border-sky-200 bg-gradient-to-br from-sky-50 to-white",
  "border-violet-200 bg-gradient-to-br from-violet-50 to-white",
  "border-emerald-200 bg-gradient-to-br from-emerald-50 to-white",
  "border-amber-200 bg-gradient-to-br from-amber-50 to-white",
] as const;

function monthStartIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const params = await searchParams;
  const { tecnico } = await requireTecnico();
  const supabase = await createSupabaseServerClient();
  const today = new Date().toISOString().slice(0, 10);

  const [
    cursosCount,
    disciplinasCount,
    turmasCount,
    aulasFuturasCount,
    aulasHojeCount,
    aulasPassadasCount,
    aulasProximasResult,
    aulasRecentesResult,
    labsResult,
    itensEstoqueCount,
    movimentacoesMesCount,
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
        "id_aula, data_aula, inicio_aula, fim_aula, turma:id_turma(codigo_turma), laboratorio:id_lab(nome_lab)",
      )
      .gte("data_aula", today)
      .order("data_aula")
      .order("inicio_aula")
      .limit(6),
    supabase
      .from("aula")
      .select(
        "id_aula, data_aula, inicio_aula, fim_aula, turma:id_turma(codigo_turma), laboratorio:id_lab(nome_lab)",
      )
      .lt("data_aula", today)
      .order("data_aula", { ascending: false })
      .order("inicio_aula", { ascending: false })
      .limit(6),
    supabase
      .from("laboratorio")
      .select("id_lab, nome_lab, local_lab, tecnico:id_tec_responsavel(nome_tec)")
      .order("nome_lab")
      .limit(5),
    supabase.from("item_estoque").select("id_item", { count: "exact", head: true }),
    supabase
      .from("movimentacao_estoque")
      .select("id_movimentacao", { count: "exact", head: true })
      .gte("data_movimentacao", `${monthStartIso()}T00:00:00`),
  ]);

  const aulasProximas = aulasProximasResult.data ?? [];
  const aulasRecentes = aulasRecentesResult.data ?? [];
  const labs = labsResult.data ?? [];

  const aulasHojeTotal = aulasHojeCount.count ?? 0;
  const aulasFuturasTotal = aulasFuturasCount.count ?? 0;
  const aulasPassadasTotal = aulasPassadasCount.count ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <Card className="overflow-hidden p-0">
        <div className="relative overflow-hidden bg-gradient-to-br from-neutral-950 via-neutral-900 to-neutral-800 px-6 py-7 text-white sm:px-8">
          <div className="pointer-events-none absolute -left-24 top-0 h-56 w-56 rounded-full bg-sky-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -right-14 top-8 h-52 w-52 rounded-full bg-emerald-400/15 blur-3xl" />
          <div className="relative">
            <p className="text-xs uppercase tracking-[0.24em] text-white/70">
              Painel ClassOps
            </p>
            <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
              <h1 className="max-w-3xl text-3xl font-semibold leading-tight md:text-4xl">
                Olá, {tecnico.nome_tec}. Acompanhe aulas e estoque com mais clareza.
              </h1>
              <div className="rounded-[var(--radius-lg)] border border-white/20 bg-white/10 px-4 py-3 text-sm text-white/85">
                {new Intl.DateTimeFormat("pt-BR", { dateStyle: "full" }).format(new Date())}
              </div>
            </div>
            <p className="mt-3 max-w-2xl text-sm text-white/75">
              Visão rápida do calendário acadêmico e da movimentação de materiais em
              laboratório.
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-[var(--radius-lg)] border border-white/15 bg-white/[0.08] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-white/70">Aulas hoje</p>
                <p className="mt-2 text-2xl font-semibold">{aulasHojeTotal}</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-sky-300/35 bg-sky-400/15 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-sky-100">Próximas</p>
                <p className="mt-2 text-2xl font-semibold text-sky-100">{aulasFuturasTotal}</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-amber-300/35 bg-amber-400/15 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.18em] text-amber-100">Concluídas</p>
                <p className="mt-2 text-2xl font-semibold text-amber-100">{aulasPassadasTotal}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-3 border-t border-black/10 bg-white px-6 py-4 text-sm sm:grid-cols-3 sm:px-8">
          <p className="rounded-[var(--radius-lg)] border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">
            Cursos ativos: <strong>{cursosCount.count ?? 0}</strong>
          </p>
          <p className="rounded-[var(--radius-lg)] border border-violet-200 bg-violet-50 px-3 py-2 text-violet-700">
            Itens em estoque: <strong>{itensEstoqueCount.count ?? 0}</strong>
          </p>
          <p className="rounded-[var(--radius-lg)] border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-700">
            Movimentações no mês: <strong>{movimentacoesMesCount.count ?? 0}</strong>
          </p>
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

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {dashboardNavItems
          .filter((item) => item.href !== "/dashboard")
          .map((item, index) => (
            <Link key={item.href} href={item.href}>
              <Card
                className={`h-full p-5 transition hover:-translate-y-0.5 ${quickCardStyles[index % quickCardStyles.length]}`}
              >
                <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-muted)]">
                  {item.tag}
                </p>
                <p className="mt-2 text-lg font-semibold text-[color:var(--color-fg)]">
                  {item.label}
                </p>
                <p className="mt-1 text-sm text-[color:var(--color-muted)]">Acessar módulo</p>
              </Card>
            </Link>
          ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Próximas aulas</h2>
            <Link
              href="/dashboard/aulas"
              className="text-sm text-sky-700 transition hover:underline"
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
                  title={`${aula.turma?.codigo_turma ?? "Turma"} | ${
                    aula.laboratorio?.nome_lab ?? "Laboratório"
                  }`}
                  meta={`${new Intl.DateTimeFormat("pt-BR").format(
                    new Date(`${aula.data_aula}T00:00:00`),
                  )} ${aula.inicio_aula.slice(0, 5)}-${aula.fim_aula.slice(0, 5)}`}
                />
              ))
            ) : (
              <p className="text-sm text-[color:var(--color-muted)]">
                Nenhuma aula futura cadastrada.
              </p>
            )}
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Aulas concluídas
            </h2>
            <Link
              href="/dashboard/aulas"
              className="text-sm text-amber-700 transition hover:underline"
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
                  title={`${aula.turma?.codigo_turma ?? "Turma"} | ${
                    aula.laboratorio?.nome_lab ?? "Laboratório"
                  }`}
                  meta={`${new Intl.DateTimeFormat("pt-BR").format(
                    new Date(`${aula.data_aula}T00:00:00`),
                  )} ${aula.inicio_aula.slice(0, 5)}-${aula.fim_aula.slice(0, 5)}`}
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

      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="p-5 sm:p-6">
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

        <Card className="p-5 sm:p-6">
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
            <p className="rounded-[var(--radius-lg)] border border-violet-200 bg-violet-50 px-3 py-2 text-violet-700">
              Itens cadastrados: <strong>{itensEstoqueCount.count ?? 0}</strong>
            </p>
            <p className="rounded-[var(--radius-lg)] border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-700">
              Movimentações no mês: <strong>{movimentacoesMesCount.count ?? 0}</strong>
            </p>
            <p className="rounded-[var(--radius-lg)] border border-slate-200 bg-slate-50 px-3 py-2 text-slate-700">
              Acesse o módulo de estoque para registrar entradas, saídas e ajustes.
            </p>
          </div>
        </Card>
      </section>
    </div>
  );
}
