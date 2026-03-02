import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { parseIdTokenFromLookup } from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  buildTurmaBaseLabel,
  buildTurmaLabelMap,
  type TurmaLabelInput,
} from "@/lib/turma-label";

import { deleteAula } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  mes?: string;
  periodo_inicio?: string;
  periodo_fim?: string;
  turma?: string;
  lab?: string;
  q?: string;
  status?: string;
}>;

interface AulasPageProps {
  searchParams: SearchParams;
}

type AulaStatusFilter = "todas" | "finalizadas" | "nao_finalizadas";

interface ClockSnapshot {
  dateIso: string;
  minutesOfDay: number;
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

function resolveLabLabel(nomeLab: string | null | undefined) {
  if (!nomeLab) {
    return "Laboratório";
  }
  return nomeLab.trim();
}

function normalizeStatusFilter(value: string | undefined): AulaStatusFilter {
  if (value === "finalizadas" || value === "nao_finalizadas") {
    return value;
  }
  return "todas";
}

function getNowClock(timeZone = "America/Sao_Paulo"): ClockSnapshot {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());

  const values = parts
    .filter((part) => part.type !== "literal")
    .reduce<Record<string, string>>((accumulator, part) => {
      accumulator[part.type] = part.value;
      return accumulator;
    }, {});

  const year = values.year ?? "1970";
  const month = values.month ?? "01";
  const day = values.day ?? "01";
  const hour = Number(values.hour ?? "0");
  const minute = Number(values.minute ?? "0");

  return {
    dateIso: `${year}-${month}-${day}`,
    minutesOfDay: hour * 60 + minute,
  };
}

function timeToMinutes(timeValue: string) {
  const [hourRaw, minuteRaw] = timeValue.split(":");
  const hour = Number(hourRaw ?? "0");
  const minute = Number(minuteRaw ?? "0");
  return hour * 60 + minute;
}

function isAulaFinalizada(
  aula: Pick<AulaView, "data_aula" | "fim_aula">,
  nowClock: ClockSnapshot,
) {
  if (aula.data_aula < nowClock.dateIso) {
    return true;
  }
  if (aula.data_aula > nowClock.dateIso) {
    return false;
  }
  return timeToMinutes(aula.fim_aula) <= nowClock.minutesOfDay;
}

function buildMonthHref(
  targetMonth: string,
  params: {
    turma?: string;
    lab?: string;
    q?: string;
    status?: AulaStatusFilter;
    periodo_inicio?: string;
    periodo_fim?: string;
  },
) {
  const query = new URLSearchParams();
  query.set("mes", targetMonth);
  if (params.q) query.set("q", params.q);
  if (params.turma) query.set("turma", params.turma);
  if (params.lab) query.set("lab", params.lab);
  if (params.status && params.status !== "todas") query.set("status", params.status);
  if (params.periodo_inicio) query.set("periodo_inicio", params.periodo_inicio);
  if (params.periodo_fim) query.set("periodo_fim", params.periodo_fim);
  return `/dashboard/aulas?${query.toString()}`;
}

function buildCreateAulaHref(targetDate: string, monthKey: string) {
  const query = new URLSearchParams();
  query.set("mes", monthKey);
  query.set("data", targetDate);
  return `/dashboard/aulas/nova?${query.toString()}`;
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

const subtleBlueButtonClass =
  "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)] shadow-sm hover:border-[color:var(--tone-info-border)] hover:bg-[color:var(--tone-info-bg)] hover:text-[color:var(--tone-info-fg)] hover:brightness-95 hover:shadow-md";

const monthlyControlBaseClass =
  "inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-semibold uppercase tracking-[0.14em] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/25";

const monthlyControlNeutralClass =
  `${monthlyControlBaseClass} border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-muted)] hover:border-[color:var(--color-fg)]/20 hover:bg-[color:var(--color-surface-muted)] hover:text-[color:var(--color-fg)]`;

const monthlyControlTodayClass =
  `${monthlyControlBaseClass} border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)] shadow-sm hover:border-[color:var(--color-fg)]/20 hover:bg-[color:var(--color-surface-muted)]`;

const monthlyControlTodayActiveClass =
  `${monthlyControlBaseClass} border-[color:var(--color-fg)]/20 bg-[color:var(--color-surface-muted)] text-[color:var(--color-fg)] ring-1 ring-[color:var(--color-fg)]/10`;

const quickAddDayButtonClass =
  "inline-flex h-6 w-6 items-center justify-center rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-muted)] transition hover:border-[color:var(--color-fg)]/20 hover:bg-[color:var(--color-surface-muted)] hover:text-[color:var(--color-fg)]";

export default async function AulasPage({ searchParams }: AulasPageProps) {
  await requireTecnico();
  const params = await searchParams;
  const monthKey = normalizeMonth(params.mes);
  const periodoInicio = normalizeMonth(params.periodo_inicio ?? monthKey);
  const periodoFim = normalizeMonth(params.periodo_fim ?? monthKey);
  const monthWindow = getMonthWindow(monthKey);
  const supabase = await createSupabaseServerClient();
  const selectedTurma = parseIdTokenFromLookup(params.turma ?? null);
  const selectedLab = parseIdTokenFromLookup(params.lab ?? null);
  const query = String(params.q ?? "").trim().toLowerCase();
  const statusFilter = normalizeStatusFilter(params.status);
  const nowClock = getNowClock();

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

  const aulaFinalizadaMap = new Map<number, boolean>();
  const aulas = (aulasResponse.aulas ?? []).filter((aula) => {
    const isFinalizada = isAulaFinalizada(aula, nowClock);
    aulaFinalizadaMap.set(aula.id_aula, isFinalizada);

    if (statusFilter === "finalizadas" && !isFinalizada) {
      return false;
    }
    if (statusFilter === "nao_finalizadas" && isFinalizada) {
      return false;
    }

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
  const todayKey = nowClock.dateIso;
  const selectedTurmaLookup =
    selectedTurma && turmas
      ? (() => {
          const turma = turmas.find((item) => item.id_turma === selectedTurma);
          return turma ? `${turmaLabel(turma)} | #${turma.id_turma}` : String(params.turma ?? "");
        })()
      : String(params.turma ?? "");
  const selectedLabLookup =
    selectedLab && laboratorios
      ? (() => {
          const lab = laboratorios.find((item) => item.id_lab === selectedLab);
          return lab ? `${lab.nome_lab} | #${lab.id_lab}` : String(params.lab ?? "");
        })()
      : String(params.lab ?? "");
  const monthNavState = {
    turma: selectedTurma ? String(selectedTurma) : undefined,
    lab: selectedLab ? String(selectedLab) : undefined,
    q: params.q,
    status: statusFilter,
    periodo_inicio: params.periodo_inicio,
    periodo_fim: params.periodo_fim,
  };
  const prevHref = buildMonthHref(monthWindow.prevMonth, monthNavState);
  const nextHref = buildMonthHref(monthWindow.nextMonth, monthNavState);
  const todayMonth = todayKey.slice(0, 7);
  const isCurrentMonth = monthKey === todayMonth;
  const todayHref = buildMonthHref(todayMonth, monthNavState);
  const exportPeriodLabel =
    periodoInicio === periodoFim ? periodoInicio : `${periodoInicio} até ${periodoFim}`;

  const mergedMessage = [params.message, aulasResponse.warning].filter(Boolean).join(" ");
  const mergedError = params.error ?? aulasResponse.error ?? undefined;

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Aulas"
        description="Cadastre aulas e acompanhe a agenda mensal por cores."
        createHref={`/dashboard/aulas/nova?mes=${monthKey}`}
        createLabel="Cadastrar aula"
        createVariant="secondary"
        createClassName={subtleBlueButtonClass}
      />
      <FeedbackBanner error={mergedError} message={mergedMessage || undefined} />

      <Card className="p-6 sm:p-7">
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
          className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4"
        >
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Mês
            </label>
            <Input
              type="month"
              name="mes"
              defaultValue={monthKey}
              className="h-11 min-w-0"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Buscar
            </label>
            <Input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Turma, disciplina, professor, laboratório..."
              className="h-11 min-w-0"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Status
            </label>
            <select
              name="status"
              defaultValue={statusFilter}
              className="h-11 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
            >
              <option value="todas">Todas</option>
              <option value="finalizadas">Somente finalizadas</option>
              <option value="nao_finalizadas">Não finalizadas</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Turma
            </label>
            <FkAutocomplete
              name="turma"
              defaultValue={selectedTurmaLookup}
              placeholder="Digite a turma (nome ou #ID)"
              options={(turmas ?? []).map((turma) => `${turmaLabel(turma)} | #${turma.id_turma}`)}
              className="h-11 min-w-0"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Laboratório
            </label>
            <FkAutocomplete
              name="lab"
              defaultValue={selectedLabLookup}
              placeholder="Digite o laboratório (nome ou #ID)"
              options={(laboratorios ?? []).map((lab) => `${lab.nome_lab} | #${lab.id_lab}`)}
              className="h-11 min-w-0"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Exportar de
            </label>
            <Input
              type="month"
              name="periodo_inicio"
              defaultValue={periodoInicio}
              className="h-11 min-w-0"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Exportar até
            </label>
            <Input
              type="month"
              name="periodo_fim"
              defaultValue={periodoFim}
              className="h-11 min-w-0"
            />
          </div>
          <div className="flex items-end md:col-span-2 xl:col-span-4 xl:justify-end">
            <Button
              type="submit"
              variant="secondary"
              className={`w-full md:w-auto md:min-w-[150px] ${subtleBlueButtonClass}`}
            >
              <Icons.filter aria-hidden="true" className="h-5 w-5" />
              Aplicar
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Agenda mensal</h2>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <div className="inline-flex items-center gap-1 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)]/60 p-1">
                <button
                  type="submit"
                  form="aulas-filters-form"
                  formMethod="get"
                  formAction="/api/reports/aulas/monthly/pdf?download=1"
                  className={monthlyControlNeutralClass}
                >
                PDF
                </button>
                <button
                  type="submit"
                  form="aulas-filters-form"
                  formMethod="get"
                  formAction="/api/reports/aulas/monthly/excel"
                  className={monthlyControlNeutralClass}
                >
                  Excel
                </button>
              </div>
              <span className="hidden rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)] lg:inline-flex">
                Exportação: {exportPeriodLabel}
              </span>
              <div className="inline-flex items-center gap-1 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)]/60 p-1">
                <Link href={prevHref} className={monthlyControlNeutralClass}>
                  Anterior
                </Link>
                <span className="inline-flex h-9 items-center rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]">
                  {monthWindow.monthLabel}
                </span>
                <Link href={nextHref} className={monthlyControlNeutralClass}>
                  Próximo
                </Link>
                <Link
                  href={todayHref}
                  aria-current={isCurrentMonth ? "date" : undefined}
                  aria-label="Ir para o mês atual"
                  title={isCurrentMonth ? "Você já está no mês atual" : "Voltar para o mês atual"}
                  className={`${isCurrentMonth ? monthlyControlTodayActiveClass : monthlyControlTodayClass} ${
                    isCurrentMonth ? "pointer-events-none cursor-default" : ""
                  }`}
                >
                  <Icons.calendar aria-hidden="true" className="h-3.5 w-3.5" />
                  Hoje
                </Link>
              </div>
          </div>
          </div>

          <div className="mt-4 md:hidden">
            <div className="space-y-3">
              {Array.from({ length: monthWindow.daysInMonth }, (_, index) => {
                const day = index + 1;
                const dateKey = `${monthKey}-${String(day).padStart(2, "0")}`;
                const dayAulas = aulasByDate.get(dateKey) ?? [];
                const isToday = dateKey === todayKey;
                const createAulaHref = buildCreateAulaHref(dateKey, monthKey);

                return (
                  <div
                    key={dateKey}
                    className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                        {formatDatePtBR(dateKey)}
                      </p>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                            isToday
                              ? "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]"
                              : "border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-muted)]"
                          }`}
                        >
                          {dayAulas.length} aula(s)
                        </span>
                        <Link
                          href={createAulaHref}
                          aria-label={`Cadastrar aula em ${formatDatePtBR(dateKey)}`}
                          title={`Cadastrar aula em ${formatDatePtBR(dateKey)}`}
                          className={quickAddDayButtonClass}
                        >
                          <Icons.plus aria-hidden="true" className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>

                    <div className="mt-3 space-y-2">
                      {dayAulas.length > 0 ? (
                        dayAulas.map((aula) => {
                          const isFinalizada = aulaFinalizadaMap.get(aula.id_aula) ?? false;

                          return (
                            <Link
                              key={aula.id_aula}
                              href={`/dashboard/aulas/${aula.id_aula}?mes=${monthKey}`}
                              className={`block rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3 transition hover:bg-[color:var(--color-surface-muted)] ${
                                isFinalizada ? "opacity-60" : ""
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p
                                  className={`text-sm font-semibold text-[color:var(--color-fg)] ${
                                    isFinalizada ? "line-through decoration-[1px]" : ""
                                  }`}
                                >
                                  {aula.inicio_aula.slice(0, 5)}-{aula.fim_aula.slice(0, 5)} |{" "}
                                  {turmaLabel(aula.turma)}
                                </p>
                                <span
                                  className="h-3 w-3 shrink-0 rounded-full border border-black/10"
                                  style={{ backgroundColor: aula.cor_hex }}
                                />
                              </div>
                              <p className="mt-1 inline-flex items-center gap-1 text-xs text-[color:var(--color-muted)]">
                                <Icons.flask aria-hidden="true" className="h-3 w-3" />
                                {resolveLabLabel(aula.laboratorio?.nome_lab)}
                              </p>
                            </Link>
                          );
                        })
                      ) : (
                        <p className="text-xs text-[color:var(--color-muted)]">Sem aula</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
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
                  const createAulaHref = buildCreateAulaHref(dateKey, monthKey);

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
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] uppercase tracking-[0.14em] text-[color:var(--color-muted)]">
                            {dayAulas.length}
                          </span>
                          <Link
                            href={createAulaHref}
                            aria-label={`Cadastrar aula em ${formatDatePtBR(dateKey)}`}
                            title={`Cadastrar aula em ${formatDatePtBR(dateKey)}`}
                            className={quickAddDayButtonClass}
                          >
                            <Icons.plus aria-hidden="true" className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>

                      <div className="space-y-1">
                        {dayAulas.length > 0 ? (
                          dayAulas.slice(0, 3).map((aula) => {
                            const isFinalizada = aulaFinalizadaMap.get(aula.id_aula) ?? false;
                            const labLabel = resolveLabLabel(aula.laboratorio?.nome_lab);

                            return (
                              <Link
                                key={aula.id_aula}
                                href={`/dashboard/aulas/${aula.id_aula}?mes=${monthKey}`}
                                className={`block rounded-md border px-2 py-1 text-[11px] font-medium leading-snug whitespace-normal break-words transition hover:opacity-90 ${
                                  isFinalizada ? "opacity-60" : ""
                                }`}
                                style={{
                                  borderColor: `${aula.cor_hex}66`,
                                  backgroundColor: `${aula.cor_hex}1F`,
                                  color: aula.cor_hex,
                                }}
                                title={`${aula.inicio_aula.slice(0, 5)} ${turmaLabel(aula.turma)} | ${labLabel}`}
                              >
                                <span className={isFinalizada ? "line-through decoration-[1px]" : ""}>
                                  <span className="font-semibold">{aula.inicio_aula.slice(0, 5)}</span>{" "}
                                  <span>{turmaLabel(aula.turma)}</span>
                                </span>
                                <span className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full border border-current/30 bg-white/55 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-black/70">
                                  <Icons.flask aria-hidden="true" className="h-2.5 w-2.5 shrink-0" />
                                  <span className="truncate">{labLabel}</span>
                                </span>
                              </Link>
                            );
                          })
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
                        <p className="mt-1 inline-flex items-center gap-1 text-xs text-[color:var(--color-muted)]">
                          <Icons.flask aria-hidden="true" className="h-3 w-3" />
                          {resolveLabLabel(aula.laboratorio?.nome_lab)}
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
