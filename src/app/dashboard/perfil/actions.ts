"use server";

import { revalidatePath } from "next/cache";

import { requireTecnico } from "@/lib/auth";
import { asNonEmptyString, asOptionalString, redirectWithFeedback } from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const profilePath = "/dashboard/perfil";

function normalizeEmail(value: FormDataEntryValue | null) {
  const email = asOptionalString(value)?.toLowerCase() ?? null;

  if (!email) {
    return null;
  }

  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!valid) {
    throw new Error("Informe um e-mail válido.");
  }

  return email;
}

export async function updateProfile(formData: FormData) {
  const session = await requireTecnico();

  const nomeTec = asNonEmptyString(formData.get("nome_tec"));
  if (!nomeTec) {
    redirectWithFeedback(profilePath, "error", "Informe seu nome.");
  }

  let email: string | null = null;
  try {
    email = normalizeEmail(formData.get("email"));
  } catch (error) {
    redirectWithFeedback(
      profilePath,
      "error",
      error instanceof Error ? error.message : "E-mail inválido.",
    );
  }

  const supabase = await createSupabaseServerClient();

  const { error: tecnicoError } = await supabase
    .from("tecnico")
    .update({ nome_tec: nomeTec })
    .eq("id_tec", session.tecnico.id_tec);

  if (tecnicoError) {
    redirectWithFeedback(profilePath, "error", tecnicoError.message);
  }

  const currentEmail = session.user.email?.toLowerCase() ?? "";
  const nextEmail = email?.toLowerCase() ?? "";
  const shouldUpdateEmail = nextEmail.length > 0 && nextEmail !== currentEmail;

  if (shouldUpdateEmail) {
    const { error: emailError } = await supabase.auth.updateUser({ email: nextEmail });
    if (emailError) {
      redirectWithFeedback(
        profilePath,
        "error",
        emailError.message.includes("email rate limit")
          ? "Limite de envio de e-mails atingido. Aguarde alguns minutos e tente novamente."
          : emailError.message,
      );
    }
  }

  revalidatePath("/dashboard");
  revalidatePath(profilePath);

  redirectWithFeedback(
    profilePath,
    "message",
    shouldUpdateEmail
      ? "Perfil atualizado. Confirme o novo e-mail para concluir a alteração."
      : "Perfil atualizado com sucesso.",
  );
}

