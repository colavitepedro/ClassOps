import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildTurmaBaseLabel, type TurmaLabelInput } from "@/lib/turma-label";

export type LookupSuggestion = {
  id: number;
  label: string;
  meta?: string | null;
};

type SupabaseClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

type TurmaLookupRow = TurmaLabelInput & {
  professor_nome?: string | null;
};

type AulaLookupRow = {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  fim_aula: string;
  turma: TurmaLookupRow | null;
};

type ItemLookupRow = {
  id_item: number;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: "A" | "B" | "C";
};

type LookupTable =
  | "curso"
  | "disciplina"
  | "professor"
  | "tecnico"
  | "laboratorio";

type LookupTableConfig = {
  idColumn: string;
  labelColumn: string;
};

const lookupTableConfig: Record<LookupTable, LookupTableConfig> = {
  curso: {
    idColumn: "id_curso",
    labelColumn: "nome",
  },
  disciplina: {
    idColumn: "id_disciplina",
    labelColumn: "nome",
  },
  professor: {
    idColumn: "id_prof",
    labelColumn: "nome",
  },
  tecnico: {
    idColumn: "id_tec",
    labelColumn: "nome_tec",
  },
  laboratorio: {
    idColumn: "id_lab",
    labelColumn: "nome_lab",
  },
};

function formatDatePtBR(value: string) {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

export function formatTurmaLookupLabel(turma: TurmaLookupRow | null | undefined) {
  if (!turma) {
    return null;
  }

  return buildTurmaBaseLabel(turma, {
    includeProfessor: true,
  });
}

export function formatAulaLookupLabel(aula: AulaLookupRow | null | undefined) {
  if (!aula) {
    return null;
  }

  const turmaLabel = formatTurmaLookupLabel(aula.turma) ?? "Turma";
  return `${formatDatePtBR(aula.data_aula)} ${aula.inicio_aula.slice(0, 5)}-${aula.fim_aula.slice(0, 5)} | ${turmaLabel}`;
}

export function formatItemLookupLabel(item: ItemLookupRow | null | undefined) {
  if (!item) {
    return null;
  }

  return `${item.nome_item} (${item.unidade_medida}) [${item.tipo_controle}]`;
}

async function getSimpleLookupLabel(
  supabase: SupabaseClient,
  table: LookupTable,
  id: number,
) {
  const config = lookupTableConfig[table];
  const { data } = await supabase
    .from(table)
    .select(`${config.idColumn}, ${config.labelColumn}`)
    .eq(config.idColumn as never, id as never)
    .maybeSingle();

  const label = String(
    (data as Record<string, unknown> | null)?.[config.labelColumn] ?? "",
  ).trim();
  return label.length > 0 ? label : null;
}

export async function getCursoLookupLabelById(id: number) {
  const supabase = await createSupabaseServerClient();
  return getSimpleLookupLabel(supabase, "curso", id);
}

export async function getDisciplinaLookupLabelById(id: number) {
  const supabase = await createSupabaseServerClient();
  return getSimpleLookupLabel(supabase, "disciplina", id);
}

export async function getProfessorLookupLabelById(id: number) {
  const supabase = await createSupabaseServerClient();
  return getSimpleLookupLabel(supabase, "professor", id);
}

export async function getTecnicoLookupLabelById(id: number) {
  const supabase = await createSupabaseServerClient();
  return getSimpleLookupLabel(supabase, "tecnico", id);
}

export async function getLaboratorioLookupLabelById(id: number) {
  const supabase = await createSupabaseServerClient();
  return getSimpleLookupLabel(supabase, "laboratorio", id);
}

export async function getTurmaLookupLabelById(id: number) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("turma")
    .select(
      "id_turma, codigo_turma, ano, semestre_letivo, turno, disciplina:id_disciplina(nome), turma_professor(professor:id_prof(nome))",
    )
    .eq("id_turma", id)
    .maybeSingle();

  return formatTurmaLookupLabel((data ?? null) as TurmaLookupRow | null);
}

export async function getItemLookupLabelById(id: number) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("item_estoque")
    .select("id_item, nome_item, unidade_medida, tipo_controle")
    .eq("id_item", id)
    .maybeSingle();

  return formatItemLookupLabel((data ?? null) as ItemLookupRow | null);
}

export async function getAulaLookupLabelById(id: number) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("aula")
    .select(
      "id_aula, data_aula, inicio_aula, fim_aula, turma:id_turma(id_turma, codigo_turma, ano, semestre_letivo, turno, disciplina:id_disciplina(nome), turma_professor(professor:id_prof(nome)))",
    )
    .eq("id_aula", id)
    .maybeSingle();

  return formatAulaLookupLabel((data ?? null) as AulaLookupRow | null);
}
