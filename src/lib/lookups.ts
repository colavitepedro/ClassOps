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
