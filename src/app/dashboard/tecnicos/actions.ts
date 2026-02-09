"use server";

import { revalidatePath } from "next/cache";

import { requireTecnico } from "@/lib/auth";
import {
  asNonEmptyString,
  asPositiveInt,
  redirectWithFeedback,
} from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const listPath = "/dashboard/tecnicos";

function revalidate() {
  revalidatePath("/dashboard");
  revalidatePath(listPath);
}

export async function updateTecnico(formData: FormData) {
  const session = await requireTecnico();

  let idTec = 0;
  try {
    idTec = asPositiveInt(formData.get("id_tec"), "técnico");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Técnico inválido.",
    );
  }

  const nomeTec = asNonEmptyString(formData.get("nome_tec"));
  const ativo = String(formData.get("ativo") ?? "") === "on";

  if (!nomeTec) {
    redirectWithFeedback(
      `${listPath}/${idTec}`,
      "error",
      "Informe o nome do técnico.",
    );
  }

  if (session.tecnico.id_tec === idTec && !ativo) {
    redirectWithFeedback(
      `${listPath}/${idTec}`,
      "error",
      "Não é permitido desativar o próprio usuário logado.",
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("tecnico")
    .update({
      nome_tec: nomeTec,
      ativo,
    })
    .eq("id_tec", idTec);

  if (error) {
    redirectWithFeedback(`${listPath}/${idTec}`, "error", error.message);
  }

  revalidate();
  redirectWithFeedback(listPath, "message", "Técnico atualizado com sucesso.");
}
