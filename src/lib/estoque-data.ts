import { getCurrentMonthKey } from "@/lib/datetime";
import { getTotalCountFromRows, normalizePageSize } from "@/lib/pagination";
import { runServerRpc } from "@/lib/supabase/rpc";

const DEFAULT_PAGE_SIZE = 30;

export type EstoqueConsultaRow = {
  id_item: number;
  id_tec_criador: number;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: "A" | "B" | "C";
  id_lab: number | null;
  nome_lab: string | null;
  quantidade_atual: number;
  total_count?: number;
};

export type MovimentacaoEstoqueRow = {
  id_movimentacao: number;
  data_movimentacao: string;
  tipo_movimentacao: "E" | "S" | "A";
  direcao_ajuste: string | null;
  qtd_movimentacao: number;
  observacao: string | null;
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
  id_lab: number;
  nome_lab: string | null;
  id_item: number;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: "A" | "B" | "C";
  total_count?: number;
};

export type EstoqueDashboardMetrics = {
  item_count: number;
  labs_count: number;
  movimentacoes_mes: number;
  saldo_total: number;
};

function resolvePageSize(pageSize: string | null | undefined) {
  return normalizePageSize(pageSize, DEFAULT_PAGE_SIZE, DEFAULT_PAGE_SIZE);
}

export async function getEstoqueConsultaRows(params: {
  q?: string | null;
  tipo?: string | null;
  idLab?: number | null;
  saldo?: string | null;
  ordem?: string | null;
  page?: string | null;
  pageSize?: string | null;
}) {
  const pageSize = resolvePageSize(params.pageSize);
  const { data, error } = await runServerRpc<EstoqueConsultaRow>("list_estoque_consulta", {
    p_query: params.q?.trim() || null,
    p_tipo: params.tipo || "all",
    p_lab_id: params.idLab ?? null,
    p_saldo: params.saldo || "all",
    p_ordem: params.ordem || "nome",
    p_page: Number(params.page ?? "1"),
    p_page_size: pageSize,
  });

  return {
    rows: data,
    totalCount: getTotalCountFromRows(data),
    pageSize,
    error,
  };
}

export async function getMovimentacoesEstoqueRows(params: {
  q?: string | null;
  tipo?: string | null;
  idLab?: number | null;
  idItem?: number | null;
  aula?: string | null;
  inicio?: string | null;
  fim?: string | null;
  page?: string | null;
  pageSize?: string | null;
}) {
  const pageSize = resolvePageSize(params.pageSize);
  const { data, error } = await runServerRpc<MovimentacaoEstoqueRow>(
    "list_movimentacoes_estoque",
    {
      p_query: params.q?.trim() || null,
      p_tipo: params.tipo || "all",
      p_lab_id: params.idLab ?? null,
      p_item_id: params.idItem ?? null,
      p_aula: params.aula || "all",
      p_data_inicio: params.inicio || null,
      p_data_fim: params.fim || null,
      p_page: Number(params.page ?? "1"),
      p_page_size: pageSize,
    },
  );

  return {
    rows: data,
    totalCount: getTotalCountFromRows(data),
    pageSize,
    error,
  };
}

export async function getEstoqueDashboardMetrics() {
  const monthStart = `${getCurrentMonthKey()}-01`;
  const { data, error } = await runServerRpc<EstoqueDashboardMetrics>(
    "get_estoque_dashboard_metrics",
    {
      p_month_start: monthStart,
    },
  );

  const metrics = data[0] ?? {
    item_count: 0,
    labs_count: 0,
    movimentacoes_mes: 0,
    saldo_total: 0,
  };

  return {
    metrics,
    error,
  };
}
