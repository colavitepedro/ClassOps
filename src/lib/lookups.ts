import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildTurmaBaseLabel, type TurmaLabelInput } from "@/lib/turma-label";

export type LookupSuggestion = {
  id: number;
  label: string;
  meta?: string | null;
};

type LaboratorioLookupInput = {
  id_lab: number;
  nome_lab: string | null;
  local_lab?: string | null;
};

type ItemLookupInput = {
  id_item: number;
  nome_item: string | null;
  unidade_medida: string | null;
  tipo_controle: "A" | "B" | "C";
};

type AulaLookupInput = {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  turma: TurmaLabelInput | null;
};

function normalizeText(value: string | null | undefined) {
  return String(value ?? "").trim();
}

export function parseLookupLimit(
  value: string | null | undefined,
  fallback = 20,
  max = 20,
) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    return fallback;
  }

  return Math.min(parsed, max);
}

export function formatTurmaLookupValue(
  turma: TurmaLabelInput | null | undefined,
) {
  if (!turma) {
    return null;
  }

  return `${buildTurmaBaseLabel(turma)} | #${turma.id_turma}`;
}

export function formatLaboratorioLookupValue(
  laboratorio: LaboratorioLookupInput | null | undefined,
) {
  if (!laboratorio) {
    return null;
  }

  const nome = normalizeText(laboratorio.nome_lab) || "Laboratório";
  return `${nome} | #${laboratorio.id_lab}`;
}

function formatDateCompact(dateIso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
    return dateIso;
  }

  const [year, month, day] = dateIso.split("-");
  return `${day}/${month}/${year}`;
}

export function formatItemLookupValue(item: ItemLookupInput | null | undefined) {
  if (!item) {
    return null;
  }

  const nome = normalizeText(item.nome_item) || "Item";
  const unidade = normalizeText(item.unidade_medida) || "-";
  return `${nome} (${unidade}) [${item.tipo_controle}] | #${item.id_item}`;
}

export function formatAulaLookupValue(aula: AulaLookupInput | null | undefined) {
  if (!aula) {
    return null;
  }

  const turmaLabel = aula.turma ? buildTurmaBaseLabel(aula.turma) : "Turma";
  return `${formatDateCompact(aula.data_aula)} ${aula.inicio_aula.slice(0, 5)} | ${turmaLabel} | #${aula.id_aula}`;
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

  return formatTurmaLookupValue((data ?? null) as TurmaLabelInput | null);
}

export async function getLaboratorioLookupLabelById(id: number) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("laboratorio")
    .select("id_lab, nome_lab, local_lab")
    .eq("id_lab", id)
    .maybeSingle();

  return formatLaboratorioLookupValue(
    (data ?? null) as LaboratorioLookupInput | null,
  );
}

export async function getItemLookupLabelById(id: number) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("item_estoque")
    .select("id_item, nome_item, unidade_medida, tipo_controle")
    .eq("id_item", id)
    .maybeSingle();

  return formatItemLookupValue((data ?? null) as ItemLookupInput | null);
}
