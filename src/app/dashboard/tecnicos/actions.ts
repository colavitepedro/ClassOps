"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth";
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
  revalidatePath("/dashboard/aulas");
  revalidatePath("/dashboard/estoque");
}

export async function updateTecnico(formData: FormData) {
  const session = await requireAdmin();

  let idTec = 0;
  try {
    idTec = asPositiveInt(formData.get("id_tec"), "tecnico");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Tecnico invalido.",
    );
  }

  const nomeTec = asNonEmptyString(formData.get("nome_tec"));
  const ativo = String(formData.get("ativo") ?? "") === "on";
  const isAdmin = String(formData.get("is_admin") ?? "") === "on";

  if (!nomeTec) {
    redirectWithFeedback(
      `${listPath}/${idTec}`,
      "error",
      "Informe o nome do tecnico.",
    );
  }

  if (session.tecnico.id_tec === idTec && !ativo) {
    redirectWithFeedback(
      `${listPath}/${idTec}`,
      "error",
      "Nao e permitido desativar o proprio usuario logado.",
    );
  }

  const supabase = await createSupabaseServerClient();

  if (isAdmin && !ativo) {
    redirectWithFeedback(
      `${listPath}/${idTec}`,
      "error",
      "Administrador precisa estar ativo.",
    );
  }

  const { data: currentTecnico, error: currentTecnicoError } = await supabase
    .from("tecnico")
    .select("id_tec, is_admin, ativo")
    .eq("id_tec", idTec)
    .maybeSingle();

  if (currentTecnicoError || !currentTecnico) {
    redirectWithFeedback(
      `${listPath}/${idTec}`,
      "error",
      currentTecnicoError?.message ?? "Tecnico nao encontrado.",
    );
  }

  const wasActiveAdmin = Boolean(currentTecnico.is_admin && currentTecnico.ativo);
  const willBeActiveAdmin = Boolean(isAdmin && ativo);
  const wasActive = Boolean(currentTecnico.ativo);

  if (wasActiveAdmin && !willBeActiveAdmin) {
    const { data: otherAdmins, error: otherAdminsError } = await supabase
      .from("tecnico")
      .select("id_tec")
      .eq("is_admin", true)
      .eq("ativo", true)
      .neq("id_tec", idTec)
      .limit(1);

    if (otherAdminsError) {
      redirectWithFeedback(
        `${listPath}/${idTec}`,
        "error",
        otherAdminsError.message,
      );
    }

    if (!otherAdmins || otherAdmins.length === 0) {
      redirectWithFeedback(
        `${listPath}/${idTec}`,
        "error",
        "Nao e permitido remover/desativar o ultimo administrador ativo do sistema.",
      );
    }
  }

  const { error } = await supabase
    .from("tecnico")
    .update({
      nome_tec: nomeTec,
      ativo,
      is_admin: isAdmin,
    })
    .eq("id_tec", idTec);

  if (error) {
    redirectWithFeedback(`${listPath}/${idTec}`, "error", error.message);
  }

  revalidate();

  if (wasActive && !ativo) {
    redirectWithFeedback(
      listPath,
      "message",
      "Tecnico desativado com sucesso. As aulas desse tecnico foram ocultadas.",
    );
  }

  if (!wasActive && ativo) {
    redirectWithFeedback(
      listPath,
      "message",
      "Tecnico reativado com sucesso. As aulas desse tecnico voltaram a aparecer.",
    );
  }

  redirectWithFeedback(listPath, "message", "Tecnico atualizado com sucesso.");
}

