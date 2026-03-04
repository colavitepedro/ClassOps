"use server";

import { revalidatePath } from "next/cache";

import { requireTecnico } from "@/lib/auth";
import {
  asNonEmptyString,
  asOptionalString,
  asPositiveInt,
  redirectWithFeedback,
} from "@/lib/dashboard";
import { resolveLookupId } from "@/lib/fk-lookup";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const listPath = "/dashboard/aulas";

function revalidate() {
  revalidatePath("/dashboard");
  revalidatePath(listPath);
  revalidatePath("/dashboard/estoque");
  revalidatePath("/dashboard/estoque/consulta");
}

function validateTimeRange(inicio: string, fim: string, path: string) {
  if (!inicio || !fim) {
    redirectWithFeedback(path, "error", "Informe horário inicial e final.");
  }

  if (fim <= inicio) {
    redirectWithFeedback(path, "error", "Horário final deve ser maior que o inicial.");
  }
}

function monthFromDate(date: string) {
  return date.slice(0, 7);
}

function isMissingColorColumnError(message: string | undefined) {
  return (message ?? "").toLowerCase().includes("cor_hex");
}

function normalizeHexColor(value: string | null | undefined, fallback = "#111111") {
  const parsed = String(value ?? "").trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(parsed) ? parsed : fallback;
}

async function resolveTurmaColor(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  idTurma: number,
) {
  const turmaColor = await supabase
    .from("turma")
    .select("cor_hex")
    .eq("id_turma", idTurma)
    .maybeSingle();

  if (!turmaColor.error) {
    return {
      corHex: normalizeHexColor(turmaColor.data?.cor_hex),
      warning: null as string | null,
    };
  }

  if (!isMissingColorColumnError(turmaColor.error.message)) {
    throw new Error(turmaColor.error.message);
  }

  const fallbackFromAula = await supabase
    .from("aula")
    .select("cor_hex")
    .eq("id_turma", idTurma)
    .order("id_aula", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (fallbackFromAula.error && !isMissingColorColumnError(fallbackFromAula.error.message)) {
    throw new Error(fallbackFromAula.error.message);
  }

  return {
    corHex: normalizeHexColor(fallbackFromAula.data?.cor_hex),
    warning:
      "A coluna de cor da turma ainda não está no cache do Supabase. Usando fallback de cor até aplicar as migrations pendentes.",
  };
}

function resolveCreatePath(formData: FormData) {
  const raw = asOptionalString(formData.get("return_to"));
  if (!raw || !raw.startsWith("/dashboard/aulas")) {
    return listPath;
  }
  return raw;
}

export async function createAula(formData: FormData) {
  await requireTecnico();
  const createPath = resolveCreatePath(formData);

  let idTurma: number | null = null;
  let idLab: number | null = null;
  let corHex = "#111111";
  const warnings: string[] = [];

  const dataAula = asNonEmptyString(formData.get("data_aula"));
  const inicioAula = asNonEmptyString(formData.get("inicio_aula"));
  const fimAula = asNonEmptyString(formData.get("fim_aula"));
  const observacoes = asOptionalString(formData.get("observacoes"));

  if (!dataAula) {
    redirectWithFeedback(createPath, "error", "Informe a data da aula.");
  }

  validateTimeRange(inicioAula, fimAula, createPath);

  const supabase = await createSupabaseServerClient();
  try {
    idTurma = await resolveLookupId({
      supabase,
      directValue: formData.get("id_turma"),
      lookupValue: formData.get("turma_search"),
      table: "turma",
      idColumn: "id_turma",
      labelColumn: "codigo_turma",
      fieldLabel: "turma",
    });
    idLab = await resolveLookupId({
      supabase,
      directValue: formData.get("id_lab"),
      lookupValue: formData.get("lab_search"),
      table: "laboratorio",
      idColumn: "id_lab",
      labelColumn: "nome_lab",
      fieldLabel: "laboratório",
    });
  } catch (error) {
    redirectWithFeedback(
      createPath,
      "error",
      error instanceof Error ? error.message : "Turma/laboratório inválido.",
    );
  }

  if (!idTurma || !idLab) {
    redirectWithFeedback(createPath, "error", "Informe turma e laboratório.");
  }

  try {
    const turmaColor = await resolveTurmaColor(supabase, idTurma);
    corHex = turmaColor.corHex;
    if (turmaColor.warning) {
      warnings.push(turmaColor.warning);
    }
  } catch (error) {
    redirectWithFeedback(
      createPath,
      "error",
      error instanceof Error ? error.message : "Não foi possível identificar a cor da turma.",
    );
  }

  const payloadWithColor = {
    id_turma: idTurma,
    id_lab: idLab,
    data_aula: dataAula,
    inicio_aula: inicioAula,
    fim_aula: fimAula,
    cor_hex: corHex,
    observacoes,
  };
  const payloadWithoutColor = {
    id_turma: idTurma,
    id_lab: idLab,
    data_aula: dataAula,
    inicio_aula: inicioAula,
    fim_aula: fimAula,
    observacoes,
  };

  let { error } = await supabase.from("aula").insert(payloadWithColor);

  if (error && isMissingColorColumnError(error.message)) {
    const fallback = await supabase.from("aula").insert(payloadWithoutColor);
    error = fallback.error;
    warnings.push(
      "Aula criada sem cor porque a coluna cor_hex ainda não está no cache do Supabase. Aplique as migrations pendentes.",
    );
  }

  if (error) {
    redirectWithFeedback(createPath, "error", error.message);
  }

  revalidate();
  const targetMonth = monthFromDate(dataAula);
  redirectWithFeedback(
    `${listPath}?mes=${targetMonth}`,
    "message",
    warnings.length ? `Aula cadastrada com sucesso. ${warnings.join(" ")}` : "Aula cadastrada com sucesso.",
  );
}

export async function updateAula(formData: FormData) {
  await requireTecnico();

  let idAula = 0;
  let idTurma: number | null = null;
  let idLab: number | null = null;
  let corHex = "#111111";
  const warnings: string[] = [];

  try {
    idAula = asPositiveInt(formData.get("id_aula"), "aula");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Dados da aula inválidos.",
    );
  }

  const dataAula = asNonEmptyString(formData.get("data_aula"));
  const inicioAula = asNonEmptyString(formData.get("inicio_aula"));
  const fimAula = asNonEmptyString(formData.get("fim_aula"));
  const observacoes = asOptionalString(formData.get("observacoes"));
  const editPath = `${listPath}/${idAula}/editar`;

  if (!dataAula) {
    redirectWithFeedback(editPath, "error", "Informe a data da aula.");
  }

  validateTimeRange(inicioAula, fimAula, editPath);

  const supabase = await createSupabaseServerClient();
  try {
    idTurma = await resolveLookupId({
      supabase,
      directValue: formData.get("id_turma"),
      lookupValue: formData.get("turma_search"),
      table: "turma",
      idColumn: "id_turma",
      labelColumn: "codigo_turma",
      fieldLabel: "turma",
    });
    idLab = await resolveLookupId({
      supabase,
      directValue: formData.get("id_lab"),
      lookupValue: formData.get("lab_search"),
      table: "laboratorio",
      idColumn: "id_lab",
      labelColumn: "nome_lab",
      fieldLabel: "laboratório",
    });
  } catch (error) {
    redirectWithFeedback(
      editPath,
      "error",
      error instanceof Error ? error.message : "Turma/laboratório inválido.",
    );
  }

  if (!idTurma || !idLab) {
    redirectWithFeedback(editPath, "error", "Informe turma e laboratório.");
  }

  try {
    const turmaColor = await resolveTurmaColor(supabase, idTurma);
    corHex = turmaColor.corHex;
    if (turmaColor.warning) {
      warnings.push(turmaColor.warning);
    }
  } catch (error) {
    redirectWithFeedback(
      editPath,
      "error",
      error instanceof Error ? error.message : "Não foi possível identificar a cor da turma.",
    );
  }

  const payloadWithColor = {
    id_turma: idTurma,
    id_lab: idLab,
    data_aula: dataAula,
    inicio_aula: inicioAula,
    fim_aula: fimAula,
    cor_hex: corHex,
    observacoes,
  };
  const payloadWithoutColor = {
    id_turma: idTurma,
    id_lab: idLab,
    data_aula: dataAula,
    inicio_aula: inicioAula,
    fim_aula: fimAula,
    observacoes,
  };

  let { error } = await supabase
    .from("aula")
    .update(payloadWithColor)
    .eq("id_aula", idAula);

  if (error && isMissingColorColumnError(error.message)) {
    const fallback = await supabase
      .from("aula")
      .update(payloadWithoutColor)
      .eq("id_aula", idAula);
    error = fallback.error;
    warnings.push(
      "Aula atualizada sem cor porque a coluna cor_hex ainda não está no cache do Supabase. Aplique as migrations pendentes.",
    );
  }

  if (error) {
    redirectWithFeedback(editPath, "error", error.message);
  }

  revalidate();
  const targetMonth = monthFromDate(dataAula);
  redirectWithFeedback(
    `${listPath}?mes=${targetMonth}`,
    "message",
    warnings.length ? `Aula atualizada com sucesso. ${warnings.join(" ")}` : "Aula atualizada com sucesso.",
  );
}

export async function deleteAula(formData: FormData) {
  await requireTecnico();

  let idAula = 0;
  try {
    idAula = asPositiveInt(formData.get("id_aula"), "aula");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Aula inválida.",
    );
  }

  const monthKeyRaw = asOptionalString(formData.get("mes"));
  const monthKey =
    monthKeyRaw && /^\d{4}-\d{2}$/.test(monthKeyRaw) ? monthKeyRaw : null;
  const redirectPath = monthKey ? `${listPath}?mes=${monthKey}` : listPath;

  const supabase = await createSupabaseServerClient();
  let privilegedClient: ReturnType<typeof createSupabaseAdminClient> | null = null;
  try {
    privilegedClient = createSupabaseAdminClient();
  } catch {
    privilegedClient = null;
  }

  // Defensive unlink to keep movements even in environments with legacy FK behavior.
  const unlinkClient = privilegedClient ?? supabase;
  const { error: unlinkError } = await unlinkClient
    .from("movimentacao_estoque")
    .update({ id_aula: null })
    .eq("id_aula", idAula);

  // If we do not have service role, allow the delete flow to continue and rely on FK ON DELETE SET NULL.
  if (unlinkError && privilegedClient) {
    redirectWithFeedback(
      redirectPath,
      "error",
      "Não foi possível preservar os vínculos de estoque desta aula.",
    );
  }

  const { error } = await supabase.from("aula").delete().eq("id_aula", idAula);

  if (error) {
    redirectWithFeedback(
      redirectPath,
      "error",
      "Não foi possível excluir. Verifique registros vinculados.",
    );
  }

  revalidate();
  redirectWithFeedback(
    redirectPath,
    "message",
    "Aula excluída com sucesso. Movimentações de estoque foram mantidas no histórico.",
  );
}
