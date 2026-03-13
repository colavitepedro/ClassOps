import { cache } from "react";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/supabase/server";

type TecnicoAuth = {
  id_tec: number;
  nome_tec: string;
  auth_user_id: string;
  ativo: boolean;
  is_admin: boolean;
};

const getAuthenticatedContext = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return null;
  }

  return {
    supabase,
    user: data.user,
  };
});

export const getCurrentUser = cache(async () => {
  const session = await getAuthenticatedContext();
  return session?.user ?? null;
});

export const getCurrentTecnico = cache(async () => {
  const session = await getAuthenticatedContext();

  if (!session) {
    return null;
  }

  const { supabase, user } = session;
  const { data, error } = await supabase
    .from("tecnico")
    .select("id_tec, nome_tec, auth_user_id, ativo, is_admin")
    .eq("auth_user_id", user.id)
    .eq("ativo", true)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return { user, tecnico: data as TecnicoAuth };
});

export async function requireTecnico() {
  const session = await getCurrentTecnico();

  if (!session) {
    redirect("/login?error=Conta%20sem%20perfil%20t%C3%A9cnico%20ativo");
  }

  return session;
}

export async function requireAdmin() {
  const session = await requireTecnico();

  if (!session.tecnico.is_admin) {
    redirect("/dashboard?error=Acesso%20restrito%20ao%20administrador");
  }

  return session;
}
