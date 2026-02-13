"use server";

import { revalidatePath } from "next/cache";

import { requireTecnico } from "@/lib/auth";
import {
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

  try {
    ano = asPositiveInt(formData.get("ano"), "ano");
    semestre = parseSemestre(formData.get("semestre_letivo"));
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

  const { data, error } = await supabase
    .from("turma")
    .insert({
      id_curso: idCurso,
      id_disciplina: idDisciplina,
      ano,
      semestre_letivo: semestre,
      turno,
      codigo_turma: codigoTurma,
    })
    .select("id_turma")
    .single();

  if (error || !data) {
    redirectWithFeedback(listPath, "error", error?.message ?? "Falha ao criar turma.");
  }

  await syncProfessorTurma(data.id_turma, idProfessor, supabase, listPath);

  revalidate();
  redirectWithFeedback(listPath, "message", "Turma cadastrada com sucesso.");
}

export async function updateTurma(formData: FormData) {
  await requireTecnico();

  let idTurma = 0;
  let idCurso: number | null = null;
  let idDisciplina: number | null = null;
  let ano = 0;
  let semestre = 0;

  try {
    idTurma = asPositiveInt(formData.get("id_turma"), "turma");
    ano = asPositiveInt(formData.get("ano"), "ano");
    semestre = parseSemestre(formData.get("semestre_letivo"));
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

  const { error } = await supabase
    .from("turma")
    .update({
      id_curso: idCurso,
      id_disciplina: idDisciplina,
      ano,
      semestre_letivo: semestre,
      turno,
      codigo_turma: codigoTurma,
    })
    .eq("id_turma", idTurma);

  if (error) {
    redirectWithFeedback(editPath, "error", error.message);
  }

  await syncProfessorTurma(idTurma, idProfessor, supabase, editPath);

  revalidate();
  redirectWithFeedback(listPath, "message", "Turma atualizada com sucesso.");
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
