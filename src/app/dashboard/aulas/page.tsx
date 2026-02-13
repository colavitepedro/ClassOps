import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  buildTurmaBaseLabel,
  buildTurmaLabelMap,
  type TurmaLabelInput,
} from "@/lib/turma-label";

import { createAula, deleteAula } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  mes?: string;
  periodo_inicio?: string;
  periodo_fim?: string;
  turma?: string;
  lab?: string;
  q?: string;
}>;

interface AulasPageProps {
  searchParams: SearchParams;
}

interface AulaView {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  fim_aula: string;
  cor_hex: string;
  observacoes: string | null;
  turma: {
    id_turma: number;
    codigo_turma: string;
    ano: number;
    semestre_letivo: number;
    turno?: string | null;
    disciplina?: { nome: string } | null;
    turma_professor?: Array<{ professor?: { nome: string } | null }>;
  } | null;
  laboratorio: { id_lab: number; nome_lab: string } | null;
}

function normalizeMonth(value: string | undefined) {
  if (value && /^\d{4}-\d{2}$/.test(value)) {
    return value;
  }

  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  return `${today.getFullYear()}-${month}`;
}

function getMonthWindow(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  const current = new Date(year, month - 1, 1);
  const next = new Date(year, month, 1);
  const prev = new Date(year, month - 2, 1);

  const startDate = `${monthKey}-01`;
  const endDate = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`;

  return {
    startDate,
    endDate,
    prevMonth: `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`,
    nextMonth: `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`,
    monthLabel: new Intl.DateTimeFormat("pt-BR", {
      month: "long",
      year: "numeric",
    }).format(current),
    firstWeekday: (current.getDay() + 6) % 7,
    daysInMonth: new Date(year, month, 0).getDate(),
  };
}

function formatDatePtBR(dateIso: string) {
  const [year, month, day] = dateIso.split("-");
  return `${day}/${month}/${year}`;
}

function buildMonthHref(
  targetMonth: string,
  params: {
    turma?: string;
    lab?: string;
    q?: string;
    periodo_inicio?: string;
    periodo_fim?: string;
  },
) {
  const query = new URLSearchParams();
  query.set("mes", targetMonth);
  if (params.q) query.set("q", params.q);
  if (params.turma) query.set("turma", params.turma);
  if (params.lab) query.set("lab", params.lab);
  if (params.periodo_inicio) query.set("periodo_inicio", params.periodo_inicio);
  if (params.periodo_fim) query.set("periodo_fim", params.periodo_fim);
  return `/dashboard/aulas?${query.toString()}`;
}

async function fetchAulas(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  startDate: string,
  endDate: string,
  options: { turmaId?: number | null; labId?: number | null } = {},
) {
  const selectWithColor =
    "id_aula, data_aula, inicio_aula, fim_aula, cor_hex, observacoes, turma:id_turma(id_turma,codigo_turma,ano,semestre_letivo,turno,disciplina:id_disciplina(nome),turma_professor(professor:id_prof(nome))), laboratorio:id_lab(id_lab,nome_lab)";

  let withColorQuery = supabase
    .from("aula")
    .select(selectWithColor)
    .gte("data_aula", startDate)
    .lt("data_aula", endDate);

  if (options.turmaId) {
    withColorQuery = withColorQuery.eq("id_turma", options.turmaId);
  }
  if (options.labId) {
    withColorQuery = withColorQuery.eq("id_lab", options.labId);
  }

  const withColor = await withColorQuery.order("data_aula").order("inicio_aula");

  if (!withColor.error) {
    return {
      aulas: (withColor.data ?? []) as AulaView[],
      warning: null as string | null,
      error: null as string | null,
    };
  }

  const colorColumnMissing = withColor.error.message.toLowerCase().includes("cor_hex");
  if (!colorColumnMissing) {
    return {
      aulas: [] as AulaView[],
      warning: null as string | null,
      error: withColor.error.message,
    };
  }

  const selectFallback =
    "id_aula, data_aula, inicio_aula, fim_aula, observacoes, turma:id_turma(id_turma,codigo_turma,ano,semestre_letivo,turno,disciplina:id_disciplina(nome),turma_professor(professor:id_prof(nome))), laboratorio:id_lab(id_lab,nome_lab)";

  let fallbackQuery = supabase
    .from("aula")
    .select(selectFallback)
    .gte("data_aula", startDate)
    .lt("data_aula", endDate);

  if (options.turmaId) {
    fallbackQuery = fallbackQuery.eq("id_turma", options.turmaId);
  }
  if (options.labId) {
    fallbackQuery = fallbackQuery.eq("id_lab", options.labId);
  }

  const fallback = await fallbackQuery.order("data_aula").order("inicio_aula");

  if (fallback.error) {
    return {
      aulas: [] as AulaView[],
      warning: null as string | null,
      error: fallback.error.message,
    };
  }

  const aulas = (fallback.data ?? []).map((aula) => ({
    ...aula,
    cor_hex: "#111111",
  })) as AulaView[];

  return {
    aulas,
    warning:
      "Migration de cor das aulas não aplicada. Usando cor padrão até aplicar 20260208235500_aula_color_calendar.sql.",
    error: null as string | null,
  };
}

const weekDays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export default async function AulasPage({ searchParams }: AulasPageProps) {
  await requireTecnico();
  const params = await searchParams;
  const monthKey = normalizeMonth(params.mes);
  const periodoInicio = normalizeMonth(params.periodo_inicio ?? monthKey);
  const periodoFim = normalizeMonth(params.periodo_fim ?? monthKey);
  const monthWindow = getMonthWindow(monthKey);
  const supabase = await createSupabaseServerClient();
  const selectedTurma = params.turma && /^\d+$/.test(params.turma) ? Number(params.turma) : null;
  const selectedLab = params.lab && /^\d+$/.test(params.lab) ? Number(params.lab) : null;
  const query = String(params.q ?? "").trim().toLowerCase();

  const [{ data: turmas }, { data: laboratorios }, aulasResponse] = await Promise.all([
    supabase
      .from("turma")
      .select(
        "id_turma, codigo_turma, ano, semestre_letivo, turno, disciplina:id_disciplina(nome), turma_professor(professor:id_prof(nome))",
      )
      .order("id_turma", { ascending: false }),
    supabase.from("laboratorio").select("id_lab, nome_lab").order("nome_lab"),
    fetchAulas(supabase, monthWindow.startDate, monthWindow.endDate, {
      turmaId: selectedTurma,
      labId: selectedLab,
    }),
  ]);

  const turmaBaseLabels = buildTurmaLabelMap((turmas ?? []) as TurmaLabelInput[]);
  const turmaLabelsWithProfessor = buildTurmaLabelMap(
    (turmas ?? []) as TurmaLabelInput[],
    { includeProfessor: true },
  );

  function turmaLabel(
    turma: AulaView["turma"] | TurmaLabelInput | null | undefined,
    options: { includeProfessor?: boolean } = {},
  ) {
    if (!turma) {
      return "Turma";
    }

    const labelMap = options.includeProfessor ? turmaLabelsWithProfessor : turmaBaseLabels;
    return (
      labelMap.get(turma.id_turma) ??
      buildTurmaBaseLabel(turma, { includeProfessor: options.includeProfessor })
    );
  }

  const aulas = (aulasResponse.aulas ?? []).filter((aula) => {
    if (!query) {
      return true;
    }

    const disciplinaNome = aula.turma?.disciplina?.nome ?? "";
    const professorNome = aula.turma?.turma_professor?.[0]?.professor?.nome ?? "";
    const turmaCodigo = aula.turma?.codigo_turma ?? "";
    const laboratorioNome = aula.laboratorio?.nome_lab ?? "";
    const observacoes = aula.observacoes ?? "";

    const haystack = `${turmaCodigo} ${disciplinaNome} ${professorNome} ${laboratorioNome} ${observacoes}`.toLowerCase();
    return haystack.includes(query);
  });

  const aulasByDate = new Map<string, AulaView[]>();
  aulas.forEach((aula) => {
    const current = aulasByDate.get(aula.data_aula) ?? [];
    current.push(aula);
    aulasByDate.set(aula.data_aula, current);
  });

  const totalSlots =
    Math.ceil((monthWindow.firstWeekday + monthWindow.daysInMonth) / 7) * 7;
  const todayKey = new Date().toISOString().slice(0, 10);
  const monthNavState = {
    turma: params.turma,
    lab: params.lab,
    q: params.q,
    periodo_inicio: params.periodo_inicio,
    periodo_fim: params.periodo_fim,
  };
  const prevHref = buildMonthHref(monthWindow.prevMonth, monthNavState);
  const nextHref = buildMonthHref(monthWindow.nextMonth, monthNavState);
  const exportPeriodLabel =
    periodoInicio === periodoFim ? periodoInicio : `${periodoInicio} até ${periodoFim}`;

  const mergedMessage = [params.message, aulasResponse.warning].filter(Boolean).join(" ");
  const mergedError = params.error ?? aulasResponse.error ?? undefined;

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Aulas"
        description="Cadastre aulas e acompanhe a agenda mensal por cores."
      />
      <FeedbackBanner error={mergedError} message={mergedMessage || undefined} />

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Filtros</h2>
            <p className="mt-1 text-sm text-[color:var(--color-muted)]">
              Filtre por mês, turma, laboratório ou texto (disciplina/professor/observações).
            </p>
          </div>
          <Link
            href={`/dashboard/aulas?mes=${monthKey}`}
            className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)] transition hover:border-[color:var(--color-fg)] hover:text-[color:var(--color-fg)]"
          >
            Limpar filtros
          </Link>
        </div>

        <form
          id="aulas-filters-form"
          method="GET"
          className="mt-4 grid gap-3 lg:grid-cols-[0.9fr_1fr_1fr_1fr_0.9fr_0.9fr_auto]"
        >
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Mês
            </label>
            <input
              type="month"
              name="mes"
              defaultValue={monthKey}
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Buscar
            </label>
            <input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Turma, disciplina, professor, laboratório..."
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Turma
            </label>
            <select
              name="turma"
              defaultValue={params.turma ?? ""}
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            >
              <option value="">Todas</option>
              {turmas?.map((turma) => (
                <option key={turma.id_turma} value={turma.id_turma}>
                  {turmaLabel(turma)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Laboratório
            </label>
            <select
              name="lab"
              defaultValue={params.lab ?? ""}
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            >
              <option value="">Todos</option>
              {laboratorios?.map((lab) => (
                <option key={lab.id_lab} value={lab.id_lab}>
                  {lab.nome_lab}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Exportar de
            </label>
            <input
              type="month"
              name="periodo_inicio"
              defaultValue={periodoInicio}
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Exportar até
            </label>
            <input
              type="month"
              name="periodo_fim"
              defaultValue={periodoFim}
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full lg:w-auto">
              <Icons.filter aria-hidden="true" className="h-5 w-5" />
              Aplicar
            </Button>
          </div>
        </form>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[0.7fr_1.3fr] 2xl:grid-cols-[0.62fr_1.38fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Nova aula</h2>
          <form action={createAula} className="mt-4 space-y-3">
            <select
              name="id_turma"
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              defaultValue=""
              required
            >
              <option value="" disabled>
                Selecione a turma
              </option>
              {turmas?.map((turma) => {
                return (
                  <option key={turma.id_turma} value={turma.id_turma}>
                    {turmaLabel(turma, { includeProfessor: true })}
                  </option>
                );
              })}
            </select>
            <select
              name="id_lab"
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              defaultValue=""
              required
            >
              <option value="" disabled>
                Selecione o laboratório
              </option>
              {laboratorios?.map((laboratorio) => (
                <option key={laboratorio.id_lab} value={laboratorio.id_lab}>
                  {laboratorio.nome_lab}
                </option>
              ))}
            </select>
            <input
              type="date"
              name="data_aula"
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="time"
                name="inicio_aula"
                className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
                required
              />
              <input
                type="time"
                name="fim_aula"
                className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
                required
              />
            </div>

            <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3">
              <label
                htmlFor="cor_hex"
                className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--color-muted)]"
              >
                Cor da aula
              </label>
              <div className="mt-2 flex items-center gap-3">
                <input
                  id="cor_hex"
                  type="color"
                  name="cor_hex"
                  defaultValue="#111111"
                  className="h-10 w-14 cursor-pointer rounded-md border border-[color:var(--color-border)] bg-transparent"
                />
                <p className="text-xs text-[color:var(--color-muted)]">
                  A agenda mensal usa essa cor para diferenciar as aulas.
                </p>
              </div>
            </div>

            <textarea
              name="observacoes"
              className="min-h-24 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              placeholder="Observações da aula (opcional)"
            />
            <Button type="submit" className="w-full">
              <Icons.plus aria-hidden="true" className="h-5 w-5" />
              Cadastrar aula
            </Button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Agenda mensal</h2>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                form="aulas-filters-form"
                formMethod="get"
                formAction="/api/reports/aulas/monthly/pdf?download=1"
                className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)] transition hover:border-[color:var(--color-fg)] hover:text-[color:var(--color-fg)]"
              >
                PDF
              </button>
              <button
                type="submit"
                form="aulas-filters-form"
                formMethod="get"
                formAction="/api/reports/aulas/monthly/excel"
                className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)] transition hover:border-[color:var(--color-fg)] hover:text-[color:var(--color-fg)]"
              >
                Excel
              </button>
              <span className="hidden rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)] lg:inline-flex">
                Exportação: {exportPeriodLabel}
              </span>
              <Link
                href={prevHref}
                className="rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)] transition hover:border-[color:var(--color-fg)] hover:text-[color:var(--color-fg)]"
              >
                Anterior
              </Link>
              <span className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]">
                {monthWindow.monthLabel}
              </span>
              <Link
                href={nextHref}
                className="rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)] transition hover:border-[color:var(--color-fg)] hover:text-[color:var(--color-fg)]"
              >
                Próximo
              </Link>
            </div>
          </div>

          <div className="mt-4 md:hidden">
            {aulas.length > 0 ? (
              <div className="space-y-3">
                {Array.from(new Set(aulas.map((aula) => aula.data_aula)))
                  .sort()
                  .map((dateKey) => {
                    const dayAulas = aulasByDate.get(dateKey) ?? [];
                    const isToday = dateKey === todayKey;

                    return (
                      <div
                        key={dateKey}
                        className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                            {formatDatePtBR(dateKey)}
                          </p>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                              isToday
                                ? "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]"
                                : "border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-muted)]"
                            }`}
                          >
                            {dayAulas.length} aula(s)
                          </span>
                        </div>

                        <div className="mt-3 space-y-2">
                          {dayAulas.map((aula) => (
                            <Link
                              key={aula.id_aula}
                              href={`/dashboard/aulas/${aula.id_aula}?mes=${monthKey}`}
                              className="block rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3 transition hover:bg-[color:var(--color-surface-muted)]"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                                  {aula.inicio_aula.slice(0, 5)}-{aula.fim_aula.slice(0, 5)} |{" "}
                                  {turmaLabel(aula.turma)}
                                </p>
                                <span
                                  className="h-3 w-3 shrink-0 rounded-full border border-black/10"
                                  style={{ backgroundColor: aula.cor_hex }}
                                />
                              </div>
                              <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                                {aula.laboratorio?.nome_lab ?? "Laboratório"}
                              </p>
                            </Link>
                          ))}
                        </div>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <p className="text-sm text-[color:var(--color-muted)]">
                Nenhuma aula no mês filtrado.
              </p>
            )}
          </div>

          <div className="mt-4 hidden overflow-x-auto md:block">
            <div className="min-w-[900px]">
              <div className="grid grid-cols-7 gap-2">
                {weekDays.map((day) => (
                  <div
                    key={day}
                    className="rounded-md border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-2 py-1 text-center text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]"
                  >
                    {day}
                  </div>
                ))}
              </div>

              <div className="mt-2 grid grid-cols-7 gap-2">
                {Array.from({ length: totalSlots }, (_, slot) => {
                  const day = slot - monthWindow.firstWeekday + 1;

                  if (day < 1 || day > monthWindow.daysInMonth) {
                    return (
                      <div
                        key={`blank-${slot}`}
                        className="min-h-28 rounded-lg border border-dashed border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)]/60"
                      />
                    );
                  }

                  const dateKey = `${monthKey}-${String(day).padStart(2, "0")}`;
                  const dayAulas = aulasByDate.get(dateKey) ?? [];
                  const isToday = dateKey === todayKey;

                  return (
                    <div
                      key={dateKey}
                      className="min-h-[8.75rem] rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-2"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                            isToday
                              ? "bg-[color:var(--color-accent)] text-white"
                              : "text-[color:var(--color-fg)]"
                          }`}
                        >
                          {day}
                        </span>
                        <span className="text-[10px] uppercase tracking-[0.14em] text-[color:var(--color-muted)]">
                          {dayAulas.length}
                        </span>
                      </div>

                      <div className="space-y-1">
                        {dayAulas.length > 0 ? (
                          dayAulas.slice(0, 3).map((aula) => (
                            <Link
                              key={aula.id_aula}
                              href={`/dashboard/aulas/${aula.id_aula}?mes=${monthKey}`}
                              className="block rounded-md border px-2 py-1 text-[11px] font-medium leading-snug whitespace-normal break-words transition hover:opacity-90"
                              style={{
                                borderColor: `${aula.cor_hex}66`,
                                backgroundColor: `${aula.cor_hex}1F`,
                                color: aula.cor_hex,
                              }}
                              title={`${aula.inicio_aula.slice(0, 5)} ${turmaLabel(aula.turma)}`}
                            >
                              <span className="font-semibold">{aula.inicio_aula.slice(0, 5)}</span>{" "}
                              <span>{turmaLabel(aula.turma)}</span>
                            </Link>
                          ))
                        ) : (
                          <p className="pt-2 text-xs text-[color:var(--color-muted)]">Sem aula</p>
                        )}
                        {dayAulas.length > 3 ? (
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)]">
                            +{dayAulas.length - 3} itens
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Aulas do mês selecionado
          </h2>
          <span className="text-sm text-[color:var(--color-muted)]">{aulas.length} registros</span>
        </div>

        {aulas.length > 0 ? (
          <>
            <div className="mt-4 space-y-3 md:hidden">
              {aulas.map((aula) => {
                return (
                  <div
                    key={aula.id_aula}
                    className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                          {formatDatePtBR(aula.data_aula)} {aula.inicio_aula.slice(0, 5)}-
                          {aula.fim_aula.slice(0, 5)}
                        </p>
                        <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                          {turmaLabel(aula.turma, { includeProfessor: true })}
                        </p>
                        <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                          {aula.laboratorio?.nome_lab ?? "-"}
                        </p>
                      </div>
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-black/10"
                        style={{ backgroundColor: aula.cor_hex }}
                        aria-label={`Cor ${aula.cor_hex}`}
                        title={aula.cor_hex}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Link
                        href={`/dashboard/aulas/${aula.id_aula}?mes=${monthKey}`}
                        className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                      >
                        <Icons.eye aria-hidden="true" className="h-4 w-4" />
                        Consultar
                      </Link>
                      <Link
                        href={`/dashboard/aulas/${aula.id_aula}/editar?mes=${monthKey}`}
                        className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                      >
                        <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                        Editar
                      </Link>
                      <ConfirmActionForm
                        action={deleteAula}
                        confirmTitle="Excluir aula?"
                        confirmDescription="Confirme para remover o registro da aula. As movimentações de estoque vinculadas serão mantidas no histórico."
                        confirmLabel="Excluir"
                        cancelLabel="Cancelar"
                        tone="danger"
                      >
                        <input type="hidden" name="id_aula" value={aula.id_aula} />
                        <input type="hidden" name="mes" value={monthKey} />
                        <button className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-danger)]/40 px-3 py-1 text-xs font-medium text-[color:var(--color-danger)]">
                          <Icons.trash aria-hidden="true" className="h-4 w-4" />
                          Excluir
                        </button>
                      </ConfirmActionForm>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                    <th className="px-2 py-2 font-medium">Data</th>
                    <th className="px-2 py-2 font-medium">Turma</th>
                    <th className="px-2 py-2 font-medium">Laboratório</th>
                    <th className="px-2 py-2 font-medium">Cor</th>
                    <th className="px-2 py-2 font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {aulas.map((aula) => {
                    const professorNome =
                      aula.turma?.turma_professor?.[0]?.professor?.nome ?? "Sem professor";

                    return (
                      <tr
                        key={aula.id_aula}
                        className="border-b border-[color:var(--color-border)] last:border-b-0"
                      >
                        <td className="px-2 py-3 font-medium">
                          {formatDatePtBR(aula.data_aula)} {aula.inicio_aula.slice(0, 5)}-
                          {aula.fim_aula.slice(0, 5)}
                        </td>
                        <td className="px-2 py-3">
                          {turmaLabel(aula.turma)}
                          <p className="text-xs text-[color:var(--color-muted)]">
                            {professorNome}
                          </p>
                        </td>
                        <td className="px-2 py-3">{aula.laboratorio?.nome_lab ?? "-"}</td>
                        <td className="px-2 py-3">
                          <div className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-2 py-1">
                            <span
                              className="h-3 w-3 rounded-full border border-black/10"
                              style={{ backgroundColor: aula.cor_hex }}
                            />
                            <span className="text-xs font-medium text-[color:var(--color-muted)]">
                              {aula.cor_hex}
                            </span>
                          </div>
                        </td>
                        <td className="px-2 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/dashboard/aulas/${aula.id_aula}?mes=${monthKey}`}
                              className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                            >
                              <Icons.eye aria-hidden="true" className="h-4 w-4" />
                              Consultar
                            </Link>
                            <Link
                              href={`/dashboard/aulas/${aula.id_aula}/editar?mes=${monthKey}`}
                              className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                            >
                              <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                              Editar
                            </Link>
                            <ConfirmActionForm
                              action={deleteAula}
                              confirmTitle="Excluir aula?"
                              confirmDescription="Confirme para remover o registro da aula. As movimentações de estoque vinculadas serão mantidas no histórico."
                              confirmLabel="Excluir"
                              cancelLabel="Cancelar"
                              tone="danger"
                            >
                              <input type="hidden" name="id_aula" value={aula.id_aula} />
                              <input type="hidden" name="mes" value={monthKey} />
                              <button className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-danger)]/40 px-3 py-1 text-xs font-medium text-[color:var(--color-danger)]">
                                <Icons.trash aria-hidden="true" className="h-4 w-4" />
                                Excluir
                              </button>
                            </ConfirmActionForm>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="mt-4 text-sm text-[color:var(--color-muted)]">
            Nenhuma aula cadastrada para este mês.
          </p>
        )}
      </Card>
    </div>
  );
}

