"use server";

import { revalidatePath } from "next/cache";

import { requireTecnico } from "@/lib/auth";
import {
  asNonEmptyString,
  asOptionalString,
  asPositiveInt,
  redirectWithFeedback,
} from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const listPath = "/dashboard/disciplinas";

function revalidate() {
  revalidatePath("/dashboard");
  revalidatePath(listPath);
  revalidatePath("/dashboard/turmas");
}

export async function createDisciplina(formData: FormData) {
  await requireTecnico();

  const nome = asNonEmptyString(formData.get("nome"));
  const observacoes = asOptionalString(formData.get("observacoes"));

  if (!nome) {
    redirectWithFeedback(listPath, "error", "Informe o nome da disciplina.");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("disciplina").insert({
    nome,
    observacoes,
  });

  if (error) {
    redirectWithFeedback(listPath, "error", error.message);
  }

  revalidate();
  redirectWithFeedback(listPath, "message", "Disciplina cadastrada com sucesso.");
}

export async function updateDisciplina(formData: FormData) {
  await requireTecnico();

  let idDisciplina = 0;

  try {
    idDisciplina = asPositiveInt(formData.get("id_disciplina"), "disciplina");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Disciplina inválida.",
    );
  }

  const nome = asNonEmptyString(formData.get("nome"));
  const observacoes = asOptionalString(formData.get("observacoes"));
  const editPath = `${listPath}/${idDisciplina}`;

  if (!nome) {
    redirectWithFeedback(editPath, "error", "Informe o nome da disciplina.");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("disciplina")
    .update({
      nome,
      observacoes,
    })
    .eq("id_disciplina", idDisciplina);

  if (error) {
    redirectWithFeedback(editPath, "error", error.message);
  }

  revalidate();
  redirectWithFeedback(listPath, "message", "Disciplina atualizada com sucesso.");
}

export async function deleteDisciplina(formData: FormData) {
  await requireTecnico();

  let idDisciplina = 0;

  try {
    idDisciplina = asPositiveInt(formData.get("id_disciplina"), "disciplina");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Disciplina inválida.",
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("disciplina")
    .delete()
    .eq("id_disciplina", idDisciplina);

  if (error) {
    redirectWithFeedback(
      listPath,
      "error",
      "Não foi possível excluir. Verifique vínculos com turmas ou matriz curricular.",
    );
  }

  revalidate();
  redirectWithFeedback(listPath, "message", "Disciplina excluída com sucesso.");
}
