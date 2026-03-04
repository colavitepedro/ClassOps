"use server";

import { revalidatePath } from "next/cache";

import { requireTecnico } from "@/lib/auth";
import {
  asHexColor,
  asOptionalString,
  asPositiveInt,
  redirectWithFeedback,
} from "@/lib/dashboard";
import { resolveLookupId } from "@/lib/fk-lookup";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const listPath = "/dashboard/turmas";

function revalidate() {
  revalidatePath("/dashboard");
  revalidatePath(listPath);
  revalidatePath("/dashboard/aulas");
}

function parseSemestre(value: FormDataEntryValue | null) {
  const semestre = asPositiveInt(value, "semestre letivo");

  if (![1, 2].includes(semestre)) {
    throw new Error("Semestre letivo deve ser 1 ou 2.");
  }

  return semestre;
}

function parseProfessor(value: FormDataEntryValue | null) {
  if (!value) {
    return null;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

function isMissingColorColumnError(message: string | undefined) {
  return (message ?? "").toLowerCase().includes("cor_hex");
}

async function syncProfessorTurma(
  idTurma: number,
  idProf: number | null,
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  path: string,
) {
  const { error: deleteError } = await supabase
    .from("turma_professor")
    .delete()
    .eq("id_turma", idTurma);

  if (deleteError) {
    redirectWithFeedback(path, "error", deleteError.message);
  }

  if (!idProf) {
    return;
  }

  const { error: insertError } = await supabase.from("turma_professor").insert({
    id_turma: idTurma,
    id_prof: idProf,
    papel: "Titular",
  });

  if (insertError) {
    redirectWithFeedback(path, "error", insertError.message);
  }
}

export async function createTurma(formData: FormData) {
  await requireTecnico();

  let idCurso: number | null = null;
  let idDisciplina: number | null = null;
  let ano = 0;
  let semestre = 0;
  let corHex = "#111111";

  try {
    ano = asPositiveInt(formData.get("ano"), "ano");
    semestre = parseSemestre(formData.get("semestre_letivo"));
    corHex = asHexColor(formData.get("cor_hex"), "cor da turma");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Dados da turma inválidos.",
    );
  }

  const idProf = parseProfessor(formData.get("id_prof"));
  const turno = asOptionalString(formData.get("turno"));
  const codigoTurma = asOptionalString(formData.get("codigo_turma")) ?? String(semestre);

  const supabase = await createSupabaseServerClient();
  let idProfessor = idProf;
  try {
    idCurso = await resolveLookupId({
      supabase,
      directValue: formData.get("id_curso"),
      lookupValue: formData.get("curso_search"),
      table: "curso",
      idColumn: "id_curso",
      labelColumn: "nome",
      fieldLabel: "curso",
    });
    idDisciplina = await resolveLookupId({
      supabase,
      directValue: formData.get("id_disciplina"),
      lookupValue: formData.get("disciplina_search"),
      table: "disciplina",
      idColumn: "id_disciplina",
      labelColumn: "nome",
      fieldLabel: "disciplina",
    });
    idProfessor = await resolveLookupId({
      supabase,
      directValue: formData.get("id_prof"),
      lookupValue: formData.get("professor_search"),
      table: "professor",
      idColumn: "id_prof",
      labelColumn: "nome",
      fieldLabel: "professor",
      required: false,
    });
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Falha ao identificar curso/disciplina/professor.",
    );
  }

  if (!idCurso || !idDisciplina) {
    redirectWithFeedback(listPath, "error", "Informe curso e disciplina.");
  }

  const payloadWithColor = {
    id_curso: idCurso,
    id_disciplina: idDisciplina,
    ano,
    semestre_letivo: semestre,
    turno,
    codigo_turma: codigoTurma,
    cor_hex: corHex,
  };
  const payloadWithoutColor = {
    id_curso: idCurso,
    id_disciplina: idDisciplina,
    ano,
    semestre_letivo: semestre,
    turno,
    codigo_turma: codigoTurma,
  };

  let { data, error } = await supabase
    .from("turma")
    .insert(payloadWithColor)
    .select("id_turma")
    .single();
  let warningMessage: string | null = null;

  if (error && isMissingColorColumnError(error.message)) {
    const fallback = await supabase
      .from("turma")
      .insert(payloadWithoutColor)
      .select("id_turma")
      .single();
    data = fallback.data;
    error = fallback.error;
    warningMessage =
      "Turma cadastrada sem cor porque a coluna cor_hex ainda não está no cache do Supabase. Aplique as migrations pendentes.";
  }

  if (error || !data) {
    redirectWithFeedback(listPath, "error", error?.message ?? "Falha ao criar turma.");
  }

  await syncProfessorTurma(data.id_turma, idProfessor, supabase, listPath);

  revalidate();
  redirectWithFeedback(listPath, "message", warningMessage ?? "Turma cadastrada com sucesso.");
}

export async function updateTurma(formData: FormData) {
  await requireTecnico();

  let idTurma = 0;
  let idCurso: number | null = null;
  let idDisciplina: number | null = null;
  let ano = 0;
  let semestre = 0;
  let corHex = "#111111";

  try {
    idTurma = asPositiveInt(formData.get("id_turma"), "turma");
    ano = asPositiveInt(formData.get("ano"), "ano");
    semestre = parseSemestre(formData.get("semestre_letivo"));
    corHex = asHexColor(formData.get("cor_hex"), "cor da turma");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Dados da turma inválidos.",
    );
  }

  const idProf = parseProfessor(formData.get("id_prof"));
  const turno = asOptionalString(formData.get("turno"));
  const codigoTurma = asOptionalString(formData.get("codigo_turma")) ?? String(semestre);
  const editPath = `${listPath}/${idTurma}`;

  const supabase = await createSupabaseServerClient();
  let idProfessor = idProf;
  try {
    idCurso = await resolveLookupId({
      supabase,
      directValue: formData.get("id_curso"),
      lookupValue: formData.get("curso_search"),
      table: "curso",
      idColumn: "id_curso",
      labelColumn: "nome",
      fieldLabel: "curso",
    });
    idDisciplina = await resolveLookupId({
      supabase,
      directValue: formData.get("id_disciplina"),
      lookupValue: formData.get("disciplina_search"),
      table: "disciplina",
      idColumn: "id_disciplina",
      labelColumn: "nome",
      fieldLabel: "disciplina",
    });
    idProfessor = await resolveLookupId({
      supabase,
      directValue: formData.get("id_prof"),
      lookupValue: formData.get("professor_search"),
      table: "professor",
      idColumn: "id_prof",
      labelColumn: "nome",
      fieldLabel: "professor",
      required: false,
    });
  } catch (error) {
    redirectWithFeedback(
      editPath,
      "error",
      error instanceof Error ? error.message : "Falha ao identificar curso/disciplina/professor.",
    );
  }

  if (!idCurso || !idDisciplina) {
    redirectWithFeedback(editPath, "error", "Informe curso e disciplina.");
  }

  const payloadWithColor = {
    id_curso: idCurso,
    id_disciplina: idDisciplina,
    ano,
    semestre_letivo: semestre,
    turno,
    codigo_turma: codigoTurma,
    cor_hex: corHex,
  };
  const payloadWithoutColor = {
    id_curso: idCurso,
    id_disciplina: idDisciplina,
    ano,
    semestre_letivo: semestre,
    turno,
    codigo_turma: codigoTurma,
  };

  let { error } = await supabase
    .from("turma")
    .update(payloadWithColor)
    .eq("id_turma", idTurma);
  let warningMessage: string | null = null;

  if (error && isMissingColorColumnError(error.message)) {
    const fallback = await supabase
      .from("turma")
      .update(payloadWithoutColor)
      .eq("id_turma", idTurma);
    error = fallback.error;
    warningMessage =
      "Turma atualizada sem cor porque a coluna cor_hex ainda não está no cache do Supabase. Aplique as migrations pendentes.";
  }

  if (error) {
    redirectWithFeedback(editPath, "error", error.message);
  }

  await syncProfessorTurma(idTurma, idProfessor, supabase, editPath);

  revalidate();
  redirectWithFeedback(listPath, "message", warningMessage ?? "Turma atualizada com sucesso.");
}

export async function deleteTurma(formData: FormData) {
  await requireTecnico();

  let idTurma = 0;
  try {
    idTurma = asPositiveInt(formData.get("id_turma"), "turma");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Turma inválida.",
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("turma").delete().eq("id_turma", idTurma);

  if (error) {
    redirectWithFeedback(
      listPath,
      "error",
      "Não foi possível excluir. Verifique aulas vinculadas a esta turma.",
    );
  }

  revalidate();
  redirectWithFeedback(listPath, "message", "Turma excluída com sucesso.");
}
