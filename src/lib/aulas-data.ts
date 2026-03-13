import { createSupabaseServerClient } from "@/lib/supabase/server";
import { runSupabaseRpc } from "@/lib/supabase/rpc";
import type { TurmaLabelInput } from "@/lib/turma-label";

export type AulaStatusFilter = "todas" | "finalizadas" | "nao_finalizadas";

export type AgendaAulaView = {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  fim_aula: string;
  cor_hex: string;
  observacoes: string | null;
  is_finalizada: boolean;
  turma: TurmaLabelInput | null;
  laboratorio: {
    id_lab: number;
    nome_lab: string | null;
  } | null;
};

type ClockSnapshot = {
  dateIso: string;
  minutesOfDay: number;
};

type MonthWindow = {
  startDate: string;
  endDate: string;
  prevMonth: string;
  nextMonth: string;
  monthLabel: string;
  firstWeekday: number;
  daysInMonth: number;
};

type AgendaAulaRpcRow = {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  fim_aula: string;
  cor_hex: string | null;
  observacoes: string | null;
  id_turma: number;
  codigo_turma: string | null;
  ano: number | null;
  semestre_letivo: number | null;
  turno: string | null;
  disciplina_nome: string | null;
  professor_nome: string | null;
  id_lab: number;
  nome_lab: string | null;
  is_finalizada: boolean;
};

type AgendaAulaFallbackRow = Omit<AgendaAulaView, "is_finalizada">;

function getClockSnapshot(timeZone = "America/Sao_Paulo"): ClockSnapshot {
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
  aula: Pick<AgendaAulaView, "data_aula" | "fim_aula">,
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

function matchesStatusFilter(isFinalizada: boolean, status: AulaStatusFilter) {
  if (status === "finalizadas") {
    return isFinalizada;
  }

  if (status === "nao_finalizadas") {
    return !isFinalizada;
  }

  return true;
}

function matchesQuery(
  aula: AgendaAulaView | AgendaAulaFallbackRow,
  query: string,
) {
  if (!query) {
    return true;
  }

  const disciplinaNome = aula.turma?.disciplina?.nome ?? "";
  const professorNome = aula.turma?.turma_professor?.[0]?.professor?.nome ?? "";
  const turmaCodigo = aula.turma?.codigo_turma ?? "";
  const laboratorioNome = aula.laboratorio?.nome_lab ?? "";
  const observacoes = aula.observacoes ?? "";

  const haystack =
    `${turmaCodigo} ${disciplinaNome} ${professorNome} ${laboratorioNome} ${observacoes}`.toLowerCase();

  return haystack.includes(query);
}

function toAgendaAulaView(row: AgendaAulaRpcRow): AgendaAulaView {
  return {
    id_aula: row.id_aula,
    data_aula: row.data_aula,
    inicio_aula: row.inicio_aula,
    fim_aula: row.fim_aula,
    cor_hex: row.cor_hex ?? "#111111",
    observacoes: row.observacoes,
    is_finalizada: row.is_finalizada,
    turma: {
      id_turma: row.id_turma,
      codigo_turma: row.codigo_turma,
      ano: row.ano,
      semestre_letivo: row.semestre_letivo,
      turno: row.turno,
      disciplina: { nome: row.disciplina_nome },
      turma_professor: row.professor_nome
        ? [{ professor: { nome: row.professor_nome } }]
        : null,
    },
    laboratorio: {
      id_lab: row.id_lab,
      nome_lab: row.nome_lab,
    },
  };
}

function applyFallbackFilters(
  aulas: AgendaAulaFallbackRow[],
  params: {
    query: string;
    status: AulaStatusFilter;
    clock: ClockSnapshot;
  },
) {
  return aulas
    .map((aula) => ({
      ...aula,
      is_finalizada: isAulaFinalizada(aula, params.clock),
    }))
    .filter(
      (aula) =>
        matchesStatusFilter(aula.is_finalizada, params.status) &&
        matchesQuery(aula, params.query),
    );
}

function isMissingColorColumnError(message: string | undefined) {
  return (message ?? "").toLowerCase().includes("cor_hex");
}

async function fetchAulasFallback(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  monthWindow: MonthWindow,
  params: {
    turmaId?: number | null;
    labId?: number | null;
    query: string;
    status: AulaStatusFilter;
    clock: ClockSnapshot;
  },
) {
  const selectWithColor =
    "id_aula, data_aula, inicio_aula, fim_aula, cor_hex, observacoes, turma:id_turma(id_turma,codigo_turma,ano,semestre_letivo,turno,disciplina:id_disciplina(nome),turma_professor(professor:id_prof(nome))), laboratorio:id_lab(id_lab,nome_lab)";

  let withColorQuery = supabase
    .from("aula")
    .select(selectWithColor)
    .gte("data_aula", monthWindow.startDate)
    .lt("data_aula", monthWindow.endDate);

  if (params.turmaId) {
    withColorQuery = withColorQuery.eq("id_turma", params.turmaId);
  }

  if (params.labId) {
    withColorQuery = withColorQuery.eq("id_lab", params.labId);
  }

  const withColor = await withColorQuery
    .order("data_aula")
    .order("inicio_aula");

  if (!withColor.error) {
    return {
      rows: applyFallbackFilters(
        (withColor.data ?? []) as AgendaAulaFallbackRow[],
        params,
      ),
      warning: null as string | null,
      error: null as string | null,
    };
  }

  if (!isMissingColorColumnError(withColor.error.message)) {
    return {
      rows: [] as AgendaAulaView[],
      warning: null as string | null,
      error: withColor.error.message,
    };
  }

  const selectFallback =
    "id_aula, data_aula, inicio_aula, fim_aula, observacoes, turma:id_turma(id_turma,codigo_turma,ano,semestre_letivo,turno,disciplina:id_disciplina(nome),turma_professor(professor:id_prof(nome))), laboratorio:id_lab(id_lab,nome_lab)";

  let fallbackQuery = supabase
    .from("aula")
    .select(selectFallback)
    .gte("data_aula", monthWindow.startDate)
    .lt("data_aula", monthWindow.endDate);

  if (params.turmaId) {
    fallbackQuery = fallbackQuery.eq("id_turma", params.turmaId);
  }

  if (params.labId) {
    fallbackQuery = fallbackQuery.eq("id_lab", params.labId);
  }

  const fallback = await fallbackQuery.order("data_aula").order("inicio_aula");

  if (fallback.error) {
    return {
      rows: [] as AgendaAulaView[],
      warning: null as string | null,
      error: fallback.error.message,
    };
  }

  const rows = ((fallback.data ?? []) as AgendaAulaFallbackRow[]).map(
    (aula) => ({
      ...aula,
      cor_hex: "#111111",
    }),
  );

  return {
    rows: applyFallbackFilters(rows, params),
    warning:
      "Migration de cor das aulas não aplicada. Usando cor padrão até aplicar 20260208235500_aula_color_calendar.sql.",
    error: null as string | null,
  };
}

export function normalizeMonth(value: string | undefined) {
  if (value && /^\d{4}-\d{2}$/.test(value)) {
    return value;
  }

  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  return `${today.getFullYear()}-${month}`;
}

export function normalizeStatusFilter(
  value: string | undefined,
): AulaStatusFilter {
  if (value === "finalizadas" || value === "nao_finalizadas") {
    return value;
  }

  return "todas";
}

export function getMonthWindow(monthKey: string): MonthWindow {
  const [year, month] = monthKey.split("-").map(Number);
  const current = new Date(year, month - 1, 1);
  const next = new Date(year, month, 1);
  const prev = new Date(year, month - 2, 1);

  return {
    startDate: `${monthKey}-01`,
    endDate: `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`,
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

export async function getAgendaAulas(params: {
  monthKey: string;
  turmaId?: number | null;
  labId?: number | null;
  query?: string | null;
  status?: AulaStatusFilter;
}) {
  const monthWindow = getMonthWindow(params.monthKey);
  const query = String(params.query ?? "")
    .trim()
    .toLowerCase();
  const status = normalizeStatusFilter(params.status);
  const clock = getClockSnapshot();
  const supabase = await createSupabaseServerClient();

  const rpcResult = await runSupabaseRpc<AgendaAulaRpcRow>(
    supabase,
    "list_aulas_agenda",
    {
      p_start_date: monthWindow.startDate,
      p_end_date: monthWindow.endDate,
      p_turma_id: params.turmaId ?? null,
      p_lab_id: params.labId ?? null,
      p_query: query || null,
      p_status: status,
      p_today: clock.dateIso,
      p_now_minutes: clock.minutesOfDay,
    },
  );

  if (!rpcResult.error) {
    return {
      rows: rpcResult.data.map(toAgendaAulaView),
      warning: null as string | null,
      error: null as string | null,
      todayIso: clock.dateIso,
    };
  }

  const fallback = await fetchAulasFallback(supabase, monthWindow, {
    turmaId: params.turmaId,
    labId: params.labId,
    query,
    status,
    clock,
  });

  return {
    rows: fallback.rows,
    warning: fallback.warning,
    error: fallback.error,
    todayIso: clock.dateIso,
  };
}
