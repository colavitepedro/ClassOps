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
import { createSupabaseServerClient } from "@/lib/supabase/server";

const listPath = "/dashboard/laboratorios";

function revalidate() {
  revalidatePath("/dashboard");
  revalidatePath(listPath);
}

export async function createLaboratorio(formData: FormData) {
  const session = await requireTecnico();
  const isAdmin = session.tecnico.is_admin;

  const nomeLab = asNonEmptyString(formData.get("nome_lab"));
  const localLab = asOptionalString(formData.get("local_lab"));
  const ramalLab = asOptionalString(formData.get("ramal_lab"));
  let idTecResponsavel: number | null = null;

  if (isAdmin) {
    const supabase = await createSupabaseServerClient();
    try {
      idTecResponsavel = await resolveLookupId({
        supabase,
        directValue: formData.get("id_tec_responsavel"),
        lookupValue: formData.get("tecnico_search"),
        table: "tecnico",
        idColumn: "id_tec",
        labelColumn: "nome_tec",
        fieldLabel: "técnico responsável",
        required: false,
      });
    } catch (error) {
      redirectWithFeedback(
        listPath,
        "error",
        error instanceof Error ? error.message : "Técnico inválido.",
      );
    }
  } else {
    idTecResponsavel = session.tecnico.id_tec;
  }

  if (!nomeLab) {
    redirectWithFeedback(listPath, "error", "Informe o nome do laboratório.");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("laboratorio").insert({
    nome_lab: nomeLab,
    local_lab: localLab,
    ramal_lab: ramalLab,
    id_tec_responsavel: idTecResponsavel,
  });

  if (error) {
    redirectWithFeedback(listPath, "error", error.message);
  }

  revalidate();
  redirectWithFeedback(listPath, "message", "Laboratório cadastrado com sucesso.");
}

export async function updateLaboratorio(formData: FormData) {
  const session = await requireTecnico();
  const isAdmin = session.tecnico.is_admin;

  let idLab = 0;
  let idTecResponsavel: number | null = null;

  try {
    idLab = asPositiveInt(formData.get("id_lab"), "laboratório");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Dados inválidos.",
    );
  }

  const nomeLab = asNonEmptyString(formData.get("nome_lab"));
  const localLab = asOptionalString(formData.get("local_lab"));
  const ramalLab = asOptionalString(formData.get("ramal_lab"));
  const editPath = `${listPath}/${idLab}`;

  if (!nomeLab) {
    redirectWithFeedback(editPath, "error", "Informe o nome do laboratório.");
  }

  const supabase = await createSupabaseServerClient();
  if (isAdmin) {
    try {
      idTecResponsavel = await resolveLookupId({
        supabase,
        directValue: formData.get("id_tec_responsavel"),
        lookupValue: formData.get("tecnico_search"),
        table: "tecnico",
        idColumn: "id_tec",
        labelColumn: "nome_tec",
        fieldLabel: "técnico responsável",
        required: false,
      });
    } catch (error) {
      redirectWithFeedback(
        editPath,
        "error",
        error instanceof Error ? error.message : "Técnico inválido.",
      );
    }
  }

  const payload = {
    nome_lab: nomeLab,
    local_lab: localLab,
    ramal_lab: ramalLab,
    ...(isAdmin ? { id_tec_responsavel: idTecResponsavel } : {}),
  };
  const { error } = await supabase.from("laboratorio").update(payload).eq("id_lab", idLab);

  if (error) {
    redirectWithFeedback(editPath, "error", error.message);
  }

  revalidate();
  redirectWithFeedback(listPath, "message", "Laboratório atualizado com sucesso.");
}

export async function deleteLaboratorio(formData: FormData) {
  await requireTecnico();

  let idLab = 0;

  try {
    idLab = asPositiveInt(formData.get("id_lab"), "laboratório");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Laboratório inválido.",
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("laboratorio").delete().eq("id_lab", idLab);

  if (error) {
    redirectWithFeedback(
      listPath,
      "error",
      "Não foi possível excluir. Verifique aulas, estoque e gerência vinculados.",
    );
  }

  revalidate();
  redirectWithFeedback(listPath, "message", "Laboratório excluído com sucesso.");
}
