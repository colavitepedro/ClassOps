import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildTurmaLabelMap, type TurmaLabelInput } from "@/lib/turma-label";
import { parseIdTokenFromLookup } from "@/lib/dashboard";

export type MonthlyAgendaFilters = {
  mes?: string | null;
  turma?: string | null;
  lab?: string | null;
  q?: string | null;
};

export type AgendaRangeFilters = MonthlyAgendaFilters & {
  periodo_inicio?: string | null;
  periodo_fim?: string | null;
};

export type AulaReportRow = {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  fim_aula: string;
  cor_hex: string;
  observacoes: string | null;
  turma: TurmaLabelInput | null;
  laboratorio: { id_lab: number; nome_lab: string } | null;
  turma_label: string;
  professor_nome: string;
  disciplina_nome: string;
  laboratorio_nome: string;
};

export type MonthWindow = {
  monthKey: string;
  monthLabel: string;
  startDate: string;
  endDate: string;
  firstWeekday: number;
  daysInMonth: number;
  totalSlots: number;
};

export type AgendaRangeWindow = {
  startMonthKey: string;
  endMonthKey: string;
  startMonthLabel: string;
  endMonthLabel: string;
  startDate: string;
  endDate: string;
  label: string;
  isSingleMonth: boolean;
};

function normalizeMonthKey(value: string | null | undefined) {
  if (value && /^\d{4}-\d{2}$/.test(value)) {
    return value;
  }

  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  return `${today.getFullYear()}-${month}`;
}

function monthKeyToDate(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  return new Date(year, month - 1, 1);
}

function monthLabel(monthKey: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(monthKeyToDate(monthKey));
}

function nextMonthStartDate(monthKey: string) {
  const current = monthKeyToDate(monthKey);
  const next = new Date(current.getFullYear(), current.getMonth() + 1, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`;
}

function getAgendaRangeWindow(filters: AgendaRangeFilters): AgendaRangeWindow {
  const fallbackMonth = normalizeMonthKey(filters.mes);
  let startMonthKey = normalizeMonthKey(filters.periodo_inicio ?? fallbackMonth);
  let endMonthKey = normalizeMonthKey(filters.periodo_fim ?? fallbackMonth);

  if (monthKeyToDate(startMonthKey).getTime() > monthKeyToDate(endMonthKey).getTime()) {
    const previousStart = startMonthKey;
    startMonthKey = endMonthKey;
    endMonthKey = previousStart;
  }

  const startMonthLabel = monthLabel(startMonthKey);
  const endMonthLabel = monthLabel(endMonthKey);
  const isSingleMonth = startMonthKey === endMonthKey;

  return {
    startMonthKey,
    endMonthKey,
    startMonthLabel,
    endMonthLabel,
    startDate: `${startMonthKey}-01`,
    endDate: nextMonthStartDate(endMonthKey),
    label: isSingleMonth
      ? startMonthLabel
      : `${startMonthLabel} até ${endMonthLabel}`,
    isSingleMonth,
  };
}

export function getMonthWindow(monthKeyRaw: string | null | undefined): MonthWindow {
  const monthKey = normalizeMonthKey(monthKeyRaw);
  const [year, month] = monthKey.split("-").map(Number);
  const current = new Date(year, month - 1, 1);
  const next = new Date(year, month, 1);

  const startDate = `${monthKey}-01`;
  const endDate = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`;
  const firstWeekday = (current.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const totalSlots = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  return {
    monthKey,
    monthLabel: new Intl.DateTimeFormat("pt-BR", {
      month: "long",
      year: "numeric",
    }).format(current),
    startDate,
    endDate,
    firstWeekday,
    daysInMonth,
    totalSlots,
  };
}

function isMissingColorColumnError(message: string | undefined) {
  return (message ?? "").toLowerCase().includes("cor_hex");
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

  // Push the cheapest filters into SQL so we move less data over the wire.
  if (options.turmaId) {
    withColorQuery = withColorQuery.eq("id_turma", options.turmaId);
  }
  if (options.labId) {
    withColorQuery = withColorQuery.eq("id_lab", options.labId);
  }

  const withColor = await withColorQuery.order("data_aula").order("inicio_aula");

  if (!withColor.error) {
    return {
      aulas: (withColor.data ?? []) as Array<Omit<AulaReportRow, "turma_label" | "professor_nome" | "disciplina_nome" | "laboratorio_nome">>,
      warning: null as string | null,
      error: null as string | null,
    };
  }

  if (!isMissingColorColumnError(withColor.error.message)) {
    return {
      aulas: [] as Array<Omit<AulaReportRow, "turma_label" | "professor_nome" | "disciplina_nome" | "laboratorio_nome">>,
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
      aulas: [] as Array<Omit<AulaReportRow, "turma_label" | "professor_nome" | "disciplina_nome" | "laboratorio_nome">>,
      warning: null as string | null,
      error: fallback.error.message,
    };
  }

  return {
    aulas: (fallback.data ?? []).map((aula) => ({
      ...aula,
      cor_hex: "#111111",
    })) as Array<Omit<AulaReportRow, "turma_label" | "professor_nome" | "disciplina_nome" | "laboratorio_nome">>,
    warning:
      "Migration de cor das aulas não aplicada. Usando cor padrão até aplicar 20260208235500_aula_color_calendar.sql.",
    error: null as string | null,
  };
}

function parseId(value: string | null | undefined) {
  return parseIdTokenFromLookup(value);
}

function normalizeQuery(value: string | null | undefined) {
  return String(value ?? "").trim().toLowerCase();
}

export async function getMonthlyAgendaReport(filters: MonthlyAgendaFilters) {
  const monthWindow = getMonthWindow(filters.mes);
  const selectedTurma = parseId(filters.turma);
  const selectedLab = parseId(filters.lab);
  const query = normalizeQuery(filters.q);

  const supabase = await createSupabaseServerClient();
  const result = await fetchAulas(supabase, monthWindow.startDate, monthWindow.endDate, {
    turmaId: selectedTurma,
    labId: selectedLab,
  });

  const filtered = (result.aulas ?? []).filter((aula) => {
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

  const uniqueTurmas = new Map<number, TurmaLabelInput>();
  filtered.forEach((aula) => {
    if (aula.turma) {
      uniqueTurmas.set(aula.turma.id_turma, aula.turma);
    }
  });
  const turmaLabelMap = buildTurmaLabelMap(Array.from(uniqueTurmas.values()));

  const aulas: AulaReportRow[] = filtered.map((aula) => {
    const professorNome = aula.turma?.turma_professor?.[0]?.professor?.nome ?? "";
    const disciplinaNome = aula.turma?.disciplina?.nome ?? "";
    const laboratorioNome = aula.laboratorio?.nome_lab ?? "";

    return {
      ...aula,
      turma_label: aula.turma ? turmaLabelMap.get(aula.turma.id_turma) ?? "Turma" : "Turma",
      professor_nome: professorNome,
      disciplina_nome: disciplinaNome,
      laboratorio_nome: laboratorioNome,
    };
  });

  const aulasByDate = new Map<string, AulaReportRow[]>();
  aulas.forEach((aula) => {
    const current = aulasByDate.get(aula.data_aula) ?? [];
    current.push(aula);
    aulasByDate.set(aula.data_aula, current);
  });

  // Keep stable ordering.
  aulasByDate.forEach((dayAulas) => {
    dayAulas.sort((a, b) => a.inicio_aula.localeCompare(b.inicio_aula));
  });

  return {
    monthWindow,
    aulas,
    aulasByDate,
    warning: result.warning,
    error: result.error,
    filters: {
      turma: selectedTurma,
      lab: selectedLab,
      q: query,
    },
  };
}

export async function getAgendaRangeReport(filters: AgendaRangeFilters) {
  const rangeWindow = getAgendaRangeWindow(filters);
  const selectedTurma = parseId(filters.turma);
  const selectedLab = parseId(filters.lab);
  const query = normalizeQuery(filters.q);

  const supabase = await createSupabaseServerClient();
  const result = await fetchAulas(supabase, rangeWindow.startDate, rangeWindow.endDate, {
    turmaId: selectedTurma,
    labId: selectedLab,
  });

  const filtered = (result.aulas ?? []).filter((aula) => {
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

  const uniqueTurmas = new Map<number, TurmaLabelInput>();
  filtered.forEach((aula) => {
    if (aula.turma) {
      uniqueTurmas.set(aula.turma.id_turma, aula.turma);
    }
  });
  const turmaLabelMap = buildTurmaLabelMap(Array.from(uniqueTurmas.values()));

  const aulas: AulaReportRow[] = filtered.map((aula) => {
    const professorNome = aula.turma?.turma_professor?.[0]?.professor?.nome ?? "";
    const disciplinaNome = aula.turma?.disciplina?.nome ?? "";
    const laboratorioNome = aula.laboratorio?.nome_lab ?? "";

    return {
      ...aula,
      turma_label: aula.turma ? turmaLabelMap.get(aula.turma.id_turma) ?? "Turma" : "Turma",
      professor_nome: professorNome,
      disciplina_nome: disciplinaNome,
      laboratorio_nome: laboratorioNome,
    };
  });

  const aulasByDate = new Map<string, AulaReportRow[]>();
  aulas.forEach((aula) => {
    const current = aulasByDate.get(aula.data_aula) ?? [];
    current.push(aula);
    aulasByDate.set(aula.data_aula, current);
  });

  aulasByDate.forEach((dayAulas) => {
    dayAulas.sort((a, b) => a.inicio_aula.localeCompare(b.inicio_aula));
  });

  return {
    rangeWindow,
    aulas,
    aulasByDate,
    warning: result.warning,
    error: result.error,
    filters: {
      turma: selectedTurma,
      lab: selectedLab,
      q: query,
    },
  };
}
