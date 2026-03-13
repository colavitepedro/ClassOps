import {
  getAppClockSnapshot,
  getCurrentMonthKey,
  getTodayIsoDate,
} from "@/lib/datetime";
import { runServerRpc } from "@/lib/supabase/rpc";
import type { TurmaLabelInput } from "@/lib/turma-label";

export type AulaStatusFilter = "todas" | "finalizadas" | "nao_finalizadas";

export type AgendaAulaRow = {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  fim_aula: string;
  cor_hex: string;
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

type TurmaLabelRow = {
  id_turma: number;
  codigo_turma: string | null;
  ano: number | null;
  semestre_letivo: number | null;
  turno: string | null;
  disciplina_nome: string | null;
  professor_nome: string | null;
};

export type DashboardAulasSnapshotRow = TurmaLabelRow & {
  aulas_hoje_count?: number | string | null;
  aulas_futuras_count?: number | string | null;
  aulas_mes_count?: number | string | null;
  id_aula: number | null;
  data_aula: string | null;
  inicio_aula: string | null;
  fim_aula: string | null;
  id_lab: number | null;
  nome_lab: string | null;
};

export type MonthWindow = {
  monthKey: string;
  monthLabel: string;
  startDate: string;
  endDate: string;
  prevMonth: string;
  nextMonth: string;
  firstWeekday: number;
  daysInMonth: number;
};

export function normalizeMonth(value: string | undefined) {
  if (value && /^\d{4}-\d{2}$/.test(value)) {
    return value;
  }

  return getCurrentMonthKey();
}

export function normalizeStatusFilter(value: string | undefined): AulaStatusFilter {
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
    monthKey,
    monthLabel: new Intl.DateTimeFormat("pt-BR", {
      month: "long",
      year: "numeric",
    }).format(current),
    startDate: `${monthKey}-01`,
    endDate: `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`,
    prevMonth: `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`,
    nextMonth: `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`,
    firstWeekday: (current.getDay() + 6) % 7,
    daysInMonth: new Date(year, month, 0).getDate(),
  };
}

export function toTurmaLabelInput(row: TurmaLabelRow): TurmaLabelInput {
  return {
    id_turma: row.id_turma,
    codigo_turma: row.codigo_turma,
    ano: row.ano,
    semestre_letivo: row.semestre_letivo,
    turno: row.turno,
    disciplina: { nome: row.disciplina_nome },
    turma_professor: row.professor_nome
      ? [{ professor: { nome: row.professor_nome } }]
      : null,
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
  const clock = getAppClockSnapshot();
  const { data, error } = await runServerRpc<AgendaAulaRow>("list_aulas_agenda", {
    p_start_date: monthWindow.startDate,
    p_end_date: monthWindow.endDate,
    p_turma_id: params.turmaId ?? null,
    p_lab_id: params.labId ?? null,
    p_query: params.query?.trim() || null,
    p_status: params.status ?? "todas",
    p_today: clock.dateIso,
    p_now_minutes: clock.minutesOfDay,
  });

  return {
    rows: data,
    error,
    monthWindow,
  };
}

function toCount(value: number | string | null | undefined) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export async function getDashboardAulasSnapshot() {
  const monthWindow = getMonthWindow(getCurrentMonthKey());
  const { data, error } = await runServerRpc<DashboardAulasSnapshotRow>(
    "get_dashboard_aulas_snapshot",
    {
      p_today: getTodayIsoDate(),
      p_month_start: monthWindow.startDate,
      p_month_end: monthWindow.endDate,
      p_limit: 6,
    },
  );

  const firstRow = data[0];
  const upcomingRows = data.filter(
    (row): row is DashboardAulasSnapshotRow & {
      id_aula: number;
      data_aula: string;
      inicio_aula: string;
      fim_aula: string;
      id_lab: number;
    } =>
      Number.isInteger(row.id_aula) &&
      typeof row.data_aula === "string" &&
      typeof row.inicio_aula === "string" &&
      typeof row.fim_aula === "string" &&
      Number.isInteger(row.id_lab),
  );

  return {
    counts: {
      aulasHoje: toCount(firstRow?.aulas_hoje_count),
      aulasFuturas: toCount(firstRow?.aulas_futuras_count),
      aulasMes: toCount(firstRow?.aulas_mes_count),
    },
    upcomingRows,
    monthWindow,
    error,
  };
}
