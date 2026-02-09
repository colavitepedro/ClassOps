"use server";

import { revalidatePath } from "next/cache";

import { requireTecnico } from "@/lib/auth";
import {
  asNonEmptyString,
  asPositiveInt,
  redirectWithFeedback,
} from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const listPath = "/dashboard/professores";

function revalidate() {
  revalidatePath("/dashboard");
  revalidatePath(listPath);
  revalidatePath("/dashboard/turmas");
  revalidatePath("/dashboard/aulas");
}

function normalizeEmail(value: FormDataEntryValue | null) {
  const email = asNonEmptyString(value).toLowerCase();

  if (!email) {
    return null;
  }

  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!valid) {
    throw new Error("Informe um e-mail válido para o professor.");
  }

  return email;
}

function normalizePhones(value: FormDataEntryValue | null) {
  const raw = asNonEmptyString(value);
  if (!raw) {
    return [] as string[];
  }

  const tokens = raw
    .split(/[\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);

  const unique = Array.from(new Set(tokens));

  for (const phone of unique) {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 8) {
      throw new Error(`Telefone inválido: ${phone}.`);
    }
  }

  return unique;
}

async function syncPhones(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  idProf: number,
  phones: string[],
  path: string,
) {
  const { error: deleteError } = await supabase
    .from("professor_telefone")
    .delete()
    .eq("id_prof", idProf);

  if (deleteError) {
    redirectWithFeedback(path, "error", deleteError.message);
  }

  if (phones.length === 0) {
    return;
  }

  const payload = phones.map((telefone) => ({
    id_prof: idProf,
    telefone,
  }));

  const { error: insertError } = await supabase
    .from("professor_telefone")
    .insert(payload);

  if (insertError) {
    redirectWithFeedback(path, "error", insertError.message);
  }
}

export async function createProfessor(formData: FormData) {
  await requireTecnico();

  const nome = asNonEmptyString(formData.get("nome"));
  let email: string | null = null;
  let phones: string[] = [];

  try {
    email = normalizeEmail(formData.get("email"));
    phones = normalizePhones(formData.get("telefones"));
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Dados do professor inválidos.",
    );
  }

  if (!nome) {
    redirectWithFeedback(listPath, "error", "Informe o nome do professor.");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("professor")
    .insert({
      nome,
      email,
    })
    .select("id_prof")
    .single();

  if (error || !data) {
    redirectWithFeedback(listPath, "error", error?.message ?? "Falha ao criar professor.");
  }

  await syncPhones(supabase, data.id_prof, phones, listPath);

  revalidate();
  redirectWithFeedback(listPath, "message", "Professor cadastrado com sucesso.");
}

export async function updateProfessor(formData: FormData) {
  await requireTecnico();

  let idProf = 0;
  try {
    idProf = asPositiveInt(formData.get("id_prof"), "professor");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Professor inválido.",
    );
  }

  const nome = asNonEmptyString(formData.get("nome"));
  const editPath = `${listPath}/${idProf}`;

  let email: string | null = null;
  let phones: string[] = [];

  try {
    email = normalizeEmail(formData.get("email"));
    phones = normalizePhones(formData.get("telefones"));
  } catch (error) {
    redirectWithFeedback(
      editPath,
      "error",
      error instanceof Error ? error.message : "Dados do professor inválidos.",
    );
  }

  if (!nome) {
    redirectWithFeedback(editPath, "error", "Informe o nome do professor.");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("professor")
    .update({ nome, email })
    .eq("id_prof", idProf);

  if (error) {
    redirectWithFeedback(editPath, "error", error.message);
  }

  await syncPhones(supabase, idProf, phones, editPath);

  revalidate();
  redirectWithFeedback(listPath, "message", "Professor atualizado com sucesso.");
}

export async function deleteProfessor(formData: FormData) {
  await requireTecnico();

  let idProf = 0;
  try {
    idProf = asPositiveInt(formData.get("id_prof"), "professor");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Professor inválido.",
    );
  }

  const supabase = await createSupabaseServerClient();

  const { error: relationError } = await supabase
    .from("turma_professor")
    .delete()
    .eq("id_prof", idProf);

  if (relationError) {
    redirectWithFeedback(listPath, "error", relationError.message);
  }

  const { error } = await supabase.from("professor").delete().eq("id_prof", idProf);

  if (error) {
    redirectWithFeedback(listPath, "error", "Não foi possível excluir o professor.");
  }

  revalidate();
  redirectWithFeedback(listPath, "message", "Professor excluído com sucesso.");
}
