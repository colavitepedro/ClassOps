"use server";

import { redirect } from "next/navigation";

import { env } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppUrl } from "@/lib/url";

function withMessage(path: string, key: "error" | "message", message: string) {
  return `${path}?${key}=${encodeURIComponent(message)}`;
}

function isEmailRateLimitError(message: string) {
  const normalized = message.toLowerCase();
  return (
    normalized.includes("email rate limit exceeded") ||
    (normalized.includes("rate limit") && normalized.includes("email"))
  );
}

function isAlreadyRegisteredError(message: string) {
  const normalized = message.toLowerCase();
  return (
    normalized.includes("user already registered") ||
    normalized.includes("already been registered") ||
    normalized.includes("already exists")
  );
}

function formatAuthError(message: string) {
  const normalized = message.toLowerCase();

  if (isAlreadyRegisteredError(message)) {
    return "Este e-mail já está cadastrado.";
  }

  if (normalized.includes("database error saving new user")) {
    return (
      "Falha ao criar o usuário. Aplique as migrations de auth técnico " +
      "(20260208214000_tecnico_auth_rls.sql e 20260208232000_fix_tecnico_auth_bootstrap.sql) e tente novamente."
    );
  }

  if (isEmailRateLimitError(message)) {
    return "Limite de envio de e-mails atingido. Aguarde alguns minutos e tente novamente.";
  }

  if (normalized.includes("password")) {
    return "Senha inválida. Use pelo menos 8 caracteres.";
  }

  return message;
}

async function findUserIdByEmail(email: string) {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }

  const admin = createSupabaseAdminClient();
  const normalized = email.trim().toLowerCase();

  let page = 1;
  const perPage = 200;

  // Safety cap: avoids infinite loops if pagination metadata is missing.
  for (let iter = 0; iter < 20; iter += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) {
      return null;
    }

    const match = (data.users ?? []).find(
      (user) => (user.email ?? "").toLowerCase() === normalized,
    );
    if (match) {
      return match.id;
    }

    if (!data.nextPage || data.nextPage === page) {
      return null;
    }

    page = data.nextPage;
  }

  return null;
}

async function bootstrapTecnicoProfile({
  userId,
  email,
  nomeTec,
}: {
  userId: string;
  email: string | null;
  nomeTec: string;
}) {
  if (!env.SUPABASE_SERVICE_ROLE_KEY) {
    return false;
  }

  const admin = createSupabaseAdminClient();

  const { data: existing, error: existingError } = await admin
    .from("tecnico")
    .select("id_tec")
    .eq("auth_user_id", userId)
    .maybeSingle();

  if (existingError) {
    return false;
  }

  if (existing) {
    return true;
  }

  const { data: created, error: insertError } = await admin
    .from("tecnico")
    .insert({
      nome_tec: nomeTec,
      auth_user_id: userId,
      ativo: true,
    })
    .select("id_tec")
    .single();

  if (insertError || !created) {
    return false;
  }

  if (email) {
    await admin.from("tecnico_email").upsert(
      { id_tec: created.id_tec, email: email.toLowerCase() },
      { onConflict: "email", ignoreDuplicates: true },
    );
  }

  return true;
}

async function bootstrapTecnicoProfileSelf(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  {
    userId,
    email,
    nomeTec,
  }: {
    userId: string;
    email: string | null;
    nomeTec: string;
  },
) {
  const { data: created, error } = await supabase
    .from("tecnico")
    .insert({
      nome_tec: nomeTec,
      auth_user_id: userId,
      ativo: true,
    })
    .select("id_tec")
    .single();

  if (error || !created) {
    return false;
  }

  if (email) {
    await supabase.from("tecnico_email").upsert(
      { id_tec: created.id_tec, email: email.toLowerCase() },
      { onConflict: "email", ignoreDuplicates: true },
    );
  }

  return true;
}

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    redirect(withMessage("/login", "error", "Informe e-mail e senha."));
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    redirect(
      withMessage(
        "/login",
        "error",
        formatAuthError(error?.message ?? "Falha no login."),
      ),
    );
  }

  const { data: tecnico } = await supabase
    .from("tecnico")
    .select("id_tec")
    .eq("auth_user_id", data.user.id)
    .eq("ativo", true)
    .maybeSingle();

  if (!tecnico) {
    const nomeTec =
      String(data.user.user_metadata?.nome_tec ?? data.user.user_metadata?.full_name ?? "")
        .trim() || (data.user.email ? data.user.email.split("@")[0] : "Usuário");

    const bootstrapped = env.SUPABASE_SERVICE_ROLE_KEY
      ? await bootstrapTecnicoProfile({
          userId: data.user.id,
          email: data.user.email ?? email,
          nomeTec,
        })
      : await bootstrapTecnicoProfileSelf(supabase, {
          userId: data.user.id,
          email: data.user.email ?? email,
          nomeTec,
        });

    if (!bootstrapped) {
      await supabase.auth.signOut();
      redirect(
        withMessage(
          "/login",
          "error",
          env.SUPABASE_SERVICE_ROLE_KEY
            ? "Conta sem perfil ativo. Tente novamente em instantes."
            : "Conta sem perfil ativo. Verifique a migration de técnico ou fale com o administrador.",
        ),
      );
    }
  }

  redirect("/dashboard");
}

export async function signUp(formData: FormData) {
  const nomeTec = String(formData.get("nome_tec") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (!nomeTec || !email || !password || !confirmPassword) {
    redirect(withMessage("/signup", "error", "Preencha todos os campos."));
  }

  if (password.length < 8) {
    redirect(withMessage("/signup", "error", "A senha deve ter no mínimo 8 caracteres."));
  }

  if (password !== confirmPassword) {
    redirect(withMessage("/signup", "error", "As senhas não conferem."));
  }

  const supabase = await createSupabaseServerClient();

  // Prefer admin creation when available to avoid email confirmation flows.
  // This keeps sign-up fast and removes the need for email verification.
  if (env.SUPABASE_SERVICE_ROLE_KEY) {
    const admin = createSupabaseAdminClient();
    const { data: createdByAdmin, error: adminError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        nome_tec: nomeTec,
        full_name: nomeTec,
      },
    });

    if (adminError || !createdByAdmin.user) {
      if (adminError && isAlreadyRegisteredError(adminError.message)) {
        // If the user exists (even unconfirmed), try to sign in with the provided password.
        // If email confirmation was previously enabled, we'll confirm the user via admin and try again.
        const fallback = await supabase.auth.signInWithPassword({ email, password });
        if (!fallback.error && fallback.data.user) {
          const { data: tecnico } = await supabase
            .from("tecnico")
            .select("id_tec")
            .eq("auth_user_id", fallback.data.user.id)
            .eq("ativo", true)
            .maybeSingle();

          if (!tecnico) {
            await bootstrapTecnicoProfile({
              userId: fallback.data.user.id,
              email: fallback.data.user.email ?? email,
              nomeTec,
            });
          }

          redirect("/dashboard");
        }

        const existingUserId = await findUserIdByEmail(email);
        if (existingUserId) {
          await admin.auth.admin.updateUserById(existingUserId, { email_confirm: true });

          const retry = await supabase.auth.signInWithPassword({ email, password });
          if (!retry.error && retry.data.user) {
            const { data: tecnico } = await supabase
              .from("tecnico")
              .select("id_tec")
              .eq("auth_user_id", retry.data.user.id)
              .eq("ativo", true)
              .maybeSingle();

            if (!tecnico) {
              await bootstrapTecnicoProfile({
                userId: retry.data.user.id,
                email: retry.data.user.email ?? email,
                nomeTec,
              });
            }

            redirect("/dashboard");
          }
        }

        redirect(withMessage("/login", "message", "Conta já existente. Faça login para continuar."));
      }

      redirect(withMessage("/signup", "error", formatAuthError(adminError?.message ?? "Falha ao criar conta.")));
    }

    const bootstrapped = await bootstrapTecnicoProfile({
      userId: createdByAdmin.user.id,
      email: createdByAdmin.user.email ?? email,
      nomeTec,
    });

    if (!bootstrapped) {
      redirect(withMessage("/login", "error", "Conta criada, mas o perfil não foi configurado corretamente."));
    }

    const signInResult = await supabase.auth.signInWithPassword({ email, password });

    if (signInResult.error || !signInResult.data.user) {
      redirect(withMessage("/login", "message", "Conta criada com sucesso. Faça login para continuar."));
    }

    redirect("/dashboard");
  }

  const appUrl = await getAppUrl();
  const emailRedirectTo = `${appUrl}/auth/callback?next=/dashboard`;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo,
      data: {
        nome_tec: nomeTec,
        full_name: nomeTec,
      },
    },
  });

  if (error) {
    if (isEmailRateLimitError(error.message)) {
      const signInAttempt = await supabase.auth.signInWithPassword({ email, password });

      if (!signInAttempt.error && signInAttempt.data.user) {
        redirect("/dashboard");
      }

      if (!env.SUPABASE_SERVICE_ROLE_KEY) {
        redirect(
          withMessage(
            "/signup",
            "error",
            "Limite de e-mails do Supabase atingido. Aguarde alguns minutos e tente novamente. Se a conta já existir, faça login.",
          ),
        );
      }

      const admin = createSupabaseAdminClient();
      const { data: createdByAdmin, error: adminError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          nome_tec: nomeTec,
          full_name: nomeTec,
        },
      });

      if (adminError || !createdByAdmin.user) {
        if (adminError && isAlreadyRegisteredError(adminError.message)) {
          const fallback = await supabase.auth.signInWithPassword({ email, password });
          if (!fallback.error && fallback.data.user) {
            redirect("/dashboard");
          }

          redirect(
            withMessage(
              "/login",
              "message",
              "Conta já existente. Faça login para continuar.",
            ),
          );
        }

        redirect(
          withMessage(
            "/signup",
            "error",
            formatAuthError(adminError?.message ?? "Falha ao criar conta."),
          ),
        );
      }

      const bootstrapped = await bootstrapTecnicoProfile({
        userId: createdByAdmin.user.id,
        email: createdByAdmin.user.email ?? email,
        nomeTec,
      });

      if (!bootstrapped) {
        redirect(
          withMessage(
            "/login",
            "error",
            "Conta criada, mas o perfil não foi configurado corretamente.",
          ),
        );
      }

      const signInFallback = await supabase.auth.signInWithPassword({ email, password });

      if (signInFallback.error || !signInFallback.data.user) {
        redirect(
          withMessage(
            "/login",
            "message",
            "Conta criada com sucesso. Faça login para continuar.",
          ),
        );
      }

      redirect("/dashboard");
    }

    redirect(withMessage("/signup", "error", formatAuthError(error.message)));
  }

  if (data.session) {
    await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });
  }

  if (data.session && data.user) {
    const { data: tecnico, error: tecnicoError } = await supabase
      .from("tecnico")
      .select("id_tec")
      .eq("auth_user_id", data.user.id)
      .maybeSingle();

    if (!tecnicoError && !tecnico) {
      const bootstrapped = env.SUPABASE_SERVICE_ROLE_KEY
        ? await bootstrapTecnicoProfile({
            userId: data.user.id,
            email: data.user.email ?? email,
            nomeTec,
          })
        : await bootstrapTecnicoProfileSelf(supabase, {
            userId: data.user.id,
            email: data.user.email ?? email,
            nomeTec,
          });

      if (!bootstrapped) {
        await supabase.auth.signOut();
        redirect(
          withMessage(
            "/login",
            "error",
            env.SUPABASE_SERVICE_ROLE_KEY
              ? "Conta criada, mas perfil ainda não foi configurado."
              : "Conta criada, mas o perfil não foi configurado. Verifique a migration de técnico.",
          ),
        );
      }
    }

    if (tecnicoError) {
      if (env.SUPABASE_SERVICE_ROLE_KEY) {
        await bootstrapTecnicoProfile({
          userId: data.user.id,
          email: data.user.email ?? email,
          nomeTec,
        });
      } else {
        await bootstrapTecnicoProfileSelf(supabase, {
          userId: data.user.id,
          email: data.user.email ?? email,
          nomeTec,
        });
      }
    }
  }

  if (!data.session) {
    redirect(
      withMessage(
        "/login",
        "message",
        "Conta criada com sucesso. Faça login para continuar.",
      ),
    );
  }

  redirect("/dashboard");
}

export async function sendPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!email) {
    redirect(withMessage("/forgot-password", "error", "Informe um e-mail válido."));
  }

  const supabase = await createSupabaseServerClient();
  const appUrl = await getAppUrl();
  const redirectTo = `${appUrl}/auth/callback?next=/reset-password`;

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo,
  });

  if (error) {
    redirect(withMessage("/forgot-password", "error", error.message));
  }

  redirect(
    withMessage(
      "/forgot-password",
      "message",
      "Se o e-mail existir, você receberá um link para redefinir a senha.",
    ),
  );
}

export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (!password || !confirmPassword) {
    redirect(withMessage("/reset-password", "error", "Preencha os dois campos."));
  }

  if (password.length < 8) {
    redirect(
      withMessage(
        "/reset-password",
        "error",
        "A nova senha deve ter no mínimo 8 caracteres.",
      ),
    );
  }

  if (password !== confirmPassword) {
    redirect(withMessage("/reset-password", "error", "As senhas não conferem."));
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      withMessage(
        "/login",
        "error",
        "Sessão inválida para redefinição. Solicite um novo link.",
      ),
    );
  }

  const { error } = await supabase.auth.updateUser({
    password,
  });

  if (error) {
    redirect(withMessage("/reset-password", "error", error.message));
  }

  redirect(withMessage("/dashboard", "message", "Senha atualizada com sucesso."));
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(withMessage("/login", "message", "Sessão encerrada."));
}
