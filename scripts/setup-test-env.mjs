import process from "node:process";

import { createClient } from "@supabase/supabase-js";

import { getLocalAppEnv, SEED_IDS, TEST_USER } from "./local-supabase-env.mjs";

async function findUserByEmail(client, email) {
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage });
    if (error) {
      throw error;
    }

    const users = data?.users ?? [];
    const found = users.find((user) => (user.email ?? "").toLowerCase() === email);
    if (found) {
      return found;
    }

    if (!data?.nextPage || data.nextPage === page) {
      return null;
    }

    page = data.nextPage;
  }
}

async function ensureAuthUser(client) {
  const existing = await findUserByEmail(client, TEST_USER.email);

  if (!existing) {
    const { data, error } = await client.auth.admin.createUser({
      email: TEST_USER.email,
      password: TEST_USER.password,
      email_confirm: true,
      user_metadata: {
        nome_tec: TEST_USER.nome,
        full_name: TEST_USER.nome,
      },
    });

    if (error || !data.user) {
      throw error ?? new Error("Não foi possível criar o usuário de teste.");
    }

    return data.user;
  }

  const { error } = await client.auth.admin.updateUserById(existing.id, {
    password: TEST_USER.password,
    email_confirm: true,
    user_metadata: {
      ...(existing.user_metadata ?? {}),
      nome_tec: TEST_USER.nome,
      full_name: TEST_USER.nome,
    },
  });

  if (error) {
    throw error;
  }

  return existing;
}

async function ensureTecnicoForUser(client, authUserId) {
  const { data: existing, error: existingError } = await client
    .from("tecnico")
    .select("id_tec")
    .eq("auth_user_id", authUserId)
    .maybeSingle();

  if (existingError) {
    throw existingError;
  }

  if (existing) {
    return existing.id_tec;
  }

  const { data, error } = await client
    .from("tecnico")
    .insert({
      nome_tec: TEST_USER.nome,
      auth_user_id: authUserId,
      ativo: true,
      is_admin: true,
    })
    .select("id_tec")
    .single();

  if (error || !data) {
    throw error ?? new Error("Não foi possível criar o técnico autenticado.");
  }

  return data.id_tec;
}

async function migrateSeedOwnership(client, targetTecnicoId) {
  const seedTecnicoId = SEED_IDS.tecnico;

  if (targetTecnicoId !== seedTecnicoId) {
    const ownerTables = [
      "curso",
      "disciplina",
      "professor",
      "turma",
      "aula",
      "item_estoque",
    ];

    for (const table of ownerTables) {
      const { error } = await client
        .from(table)
        .update({ id_tec_criador: targetTecnicoId })
        .eq("id_tec_criador", seedTecnicoId);

      if (error) {
        throw error;
      }
    }

    const { error: labError } = await client
      .from("laboratorio")
      .update({ id_tec_responsavel: targetTecnicoId })
      .eq("id_tec_responsavel", seedTecnicoId);

    if (labError) {
      throw labError;
    }

    const { error: movError } = await client
      .from("movimentacao_estoque")
      .update({ id_tec: targetTecnicoId })
      .eq("id_tec", seedTecnicoId);

    if (movError) {
      throw movError;
    }

    const { data: gerencias, error: gerenciaReadError } = await client
      .from("gerencia")
      .select("id_lab, dt_inicio, dt_fim, ativo")
      .eq("id_tec", seedTecnicoId);

    if (gerenciaReadError) {
      throw gerenciaReadError;
    }

    if (gerencias?.length) {
      const { error: gerenciaUpsertError } = await client.from("gerencia").upsert(
        gerencias.map((row) => ({
          id_tec: targetTecnicoId,
          id_lab: row.id_lab,
          dt_inicio: row.dt_inicio,
          dt_fim: row.dt_fim,
          ativo: row.ativo,
        })),
        { onConflict: "id_tec,id_lab,dt_inicio" },
      );

      if (gerenciaUpsertError) {
        throw gerenciaUpsertError;
      }

      const { error: gerenciaDeleteError } = await client
        .from("gerencia")
        .delete()
        .eq("id_tec", seedTecnicoId);

      if (gerenciaDeleteError) {
        throw gerenciaDeleteError;
      }
    }
  }

  const { error: tecnicoError } = await client
    .from("tecnico")
    .update({
      nome_tec: TEST_USER.nome,
      ativo: true,
      is_admin: true,
    })
    .eq("id_tec", targetTecnicoId);

  if (tecnicoError) {
    throw tecnicoError;
  }

  const { error: emailError } = await client.from("tecnico_email").upsert(
    {
      id_tec: targetTecnicoId,
      email: TEST_USER.email,
    },
    { onConflict: "email", ignoreDuplicates: false },
  );

  if (emailError) {
    throw emailError;
  }
}

async function ensureSeedStock(client) {
  const stockSeeds = [
    { id_estoque: SEED_IDS.estoque, id_item: SEED_IDS.itemReagente, quantidade_atual: 100 },
    { id_estoque: SEED_IDS.estoque, id_item: SEED_IDS.itemConsumivel, quantidade_atual: 250 },
    { id_estoque: SEED_IDS.estoque, id_item: SEED_IDS.itemEquipamento, quantidade_atual: 4 },
  ];

  const { error } = await client.from("estoque_item").upsert(stockSeeds, {
    onConflict: "id_estoque,id_item",
  });

  if (error) {
    throw error;
  }
}

async function main() {
  const env = await getLocalAppEnv();
  const admin = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );

  const user = await ensureAuthUser(admin);
  if (!user.id) {
    throw new Error("Usuário de teste sem ID válido.");
  }

  const tecnicoId = await ensureTecnicoForUser(admin, user.id);
  await migrateSeedOwnership(admin, tecnicoId);
  await ensureSeedStock(admin);

  console.log("Ambiente de teste pronto.");
  console.log(`Usuário: ${TEST_USER.email}`);
  console.log(`Técnico ativo: ${tecnicoId}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
