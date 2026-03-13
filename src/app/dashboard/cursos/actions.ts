"use server";

import { revalidatePath } from "next/cache";

import {
  asNonEmptyString,
  asOptionalString,
  asPositiveInt,
  redirectWithFeedback,
} from "@/lib/dashboard";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const listPath = "/dashboard/cursos";

function revalidate() {
  revalidatePath("/dashboard");
  revalidatePath(listPath);
}

function isMissingObservacoesColumnError(message: string | undefined) {
  const normalized = (message ?? "").toLowerCase();
  return (
    normalized.includes("observacoes") &&
    (normalized.includes("schema cache") ||
      normalized.includes("does not exist"))
  );
}

export async function createCurso(formData: FormData) {
  await requireTecnico();

  const nome = asNonEmptyString(formData.get("nome"));
  const observacoes = asOptionalString(formData.get("observacoes"));

  if (!nome) {
    redirectWithFeedback(listPath, "error", "Informe o nome do curso.");
  }

  const supabase = await createSupabaseServerClient();
  let { error } = await supabase.from("curso").insert({
    nome,
    observacoes,
  });
  let warningMessage: string | null = null;

  if (error && isMissingObservacoesColumnError(error.message)) {
    const fallback = await supabase.from("curso").insert({ nome });
    error = fallback.error;
    warningMessage =
      "Curso cadastrado sem observação porque a coluna observações ainda não está no cache do Supabase. Aplique as migrations pendentes.";
  }

  if (error) {
    redirectWithFeedback(listPath, "error", error.message);
  }

  revalidate();
  redirectWithFeedback(
    listPath,
    "message",
    warningMessage ?? "Curso cadastrado com sucesso.",
  );
}

export async function updateCurso(formData: FormData) {
  await requireTecnico();

  let idCurso = 0;

  try {
    idCurso = asPositiveInt(formData.get("id_curso"), "curso");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Curso inválido.",
    );
  }

  const nome = asNonEmptyString(formData.get("nome"));
  const observacoes = asOptionalString(formData.get("observacoes"));
  const editPath = `${listPath}/${idCurso}`;

  if (!nome) {
    redirectWithFeedback(editPath, "error", "Informe o nome do curso.");
  }

  const supabase = await createSupabaseServerClient();
  let { error } = await supabase
    .from("curso")
    .update({
      nome,
      observacoes,
    })
    .eq("id_curso", idCurso);
  let warningMessage: string | null = null;

  if (error && isMissingObservacoesColumnError(error.message)) {
    const fallback = await supabase
      .from("curso")
      .update({
        nome,
      })
      .eq("id_curso", idCurso);
    error = fallback.error;
    warningMessage =
      "Curso atualizado sem observação porque a coluna observações ainda não está no cache do Supabase. Aplique as migrations pendentes.";
  }

  if (error) {
    redirectWithFeedback(editPath, "error", error.message);
  }

  revalidate();
  redirectWithFeedback(
    listPath,
    "message",
    warningMessage ?? "Curso atualizado com sucesso.",
  );
}

export async function deleteCurso(formData: FormData) {
  await requireTecnico();

  let idCurso = 0;

  try {
    idCurso = asPositiveInt(formData.get("id_curso"), "curso");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Curso inválido.",
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("curso")
    .delete()
    .eq("id_curso", idCurso);

  if (error) {
    redirectWithFeedback(
      listPath,
      "error",
      "Não foi possível excluir. Verifique dependências em turmas/matriz.",
    );
  }

  revalidate();
  redirectWithFeedback(listPath, "message", "Curso excluído com sucesso.");
}
