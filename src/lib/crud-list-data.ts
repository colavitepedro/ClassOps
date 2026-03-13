import { getTotalCountFromRows, normalizePageSize } from "@/lib/pagination";
import { runServerRpc } from "@/lib/supabase/rpc";

const DEFAULT_PAGE_SIZE = 30;

export type CrudListParams = {
  q?: string | null;
  page?: string | null;
  pageSize?: string | null;
};

export type LaboratorioListRow = {
  id_lab: number;
  nome_lab: string;
  local_lab: string | null;
  ramal_lab: string | null;
  id_tec_responsavel: number | null;
  tecnico_nome: string | null;
  total_count?: number;
};

export type CursoListRow = {
  id_curso: number;
  nome: string;
  observacoes: string | null;
  total_count?: number;
};

export type DisciplinaListRow = {
  id_disciplina: number;
  nome: string;
  observacoes: string | null;
  total_count?: number;
};

export type ProfessorListRow = {
  id_prof: number;
  nome: string;
  email: string | null;
  telefones: string;
  total_count?: number;
};

export type TecnicoListRow = {
  id_tec: number;
  nome_tec: string;
  ativo: boolean;
  is_admin: boolean;
  auth_user_id: string | null;
  email: string | null;
  telefone: string | null;
  total_count?: number;
};

export type TurmaListRow = {
  id_turma: number;
  codigo_turma: string;
  ano: number;
  semestre_letivo: number;
  turno: string | null;
  cor_hex: string;
  curso_nome: string | null;
  disciplina_nome: string | null;
  professor_nome: string | null;
  professor_id: number | null;
  total_count?: number;
};

function resolvePageSize(pageSize: string | null | undefined) {
  return normalizePageSize(pageSize, DEFAULT_PAGE_SIZE, DEFAULT_PAGE_SIZE);
}

export async function getLaboratoriosList(params: CrudListParams) {
  const pageSize = resolvePageSize(params.pageSize);
  const { data, error } = await runServerRpc<LaboratorioListRow>("list_laboratorios", {
    p_query: params.q?.trim() || null,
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

export async function getCursosList(params: CrudListParams) {
  const pageSize = resolvePageSize(params.pageSize);
  const { data, error } = await runServerRpc<CursoListRow>("list_cursos", {
    p_query: params.q?.trim() || null,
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

export async function getDisciplinasList(params: CrudListParams) {
  const pageSize = resolvePageSize(params.pageSize);
  const { data, error } = await runServerRpc<DisciplinaListRow>(
    "list_disciplinas",
    {
      p_query: params.q?.trim() || null,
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

export async function getProfessoresList(params: CrudListParams) {
  const pageSize = resolvePageSize(params.pageSize);
  const { data, error } = await runServerRpc<ProfessorListRow>("list_professores", {
    p_query: params.q?.trim() || null,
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

export async function getTecnicosList(params: CrudListParams) {
  const pageSize = resolvePageSize(params.pageSize);
  const { data, error } = await runServerRpc<TecnicoListRow>("list_tecnicos", {
    p_query: params.q?.trim() || null,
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

export async function getTurmasList(params: CrudListParams) {
  const pageSize = resolvePageSize(params.pageSize);
  const { data, error } = await runServerRpc<TurmaListRow>("list_turmas", {
    p_query: params.q?.trim() || null,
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
