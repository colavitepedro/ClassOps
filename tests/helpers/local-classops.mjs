import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";

import { getLocalAppEnv, SEED_IDS, TEST_USER } from "../../scripts/local-supabase-env.mjs";

export { SEED_IDS, TEST_USER };

export async function getLocalClients() {
  const env = await getLocalAppEnv();

  return {
    env,
    admin: createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    }),
    anon: createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    }),
  };
}

export async function signInAsTestUser(anonClient) {
  const { data, error } = await anonClient.auth.signInWithPassword({
    email: TEST_USER.email,
    password: TEST_USER.password,
  });

  if (error || !data.session) {
    throw error ?? new Error("Não foi possível autenticar o usuário de teste.");
  }

  return anonClient;
}

export async function getTestTecnicoId(adminClient) {
  const { data, error } = await adminClient
    .from("tecnico_email")
    .select("id_tec")
    .eq("email", TEST_USER.email)
    .maybeSingle();

  if (error || !data) {
    throw error ?? new Error("Técnico de teste não encontrado.");
  }

  return data.id_tec;
}

export function makeTestToken(prefix) {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

export async function resetSeedStock(adminClient) {
  const { error } = await adminClient.from("estoque_item").upsert(
    [
      {
        id_estoque: SEED_IDS.estoque,
        id_item: SEED_IDS.itemReagente,
        quantidade_atual: 100,
      },
      {
        id_estoque: SEED_IDS.estoque,
        id_item: SEED_IDS.itemConsumivel,
        quantidade_atual: 250,
      },
      {
        id_estoque: SEED_IDS.estoque,
        id_item: SEED_IDS.itemEquipamento,
        quantidade_atual: 4,
      },
    ],
    { onConflict: "id_estoque,id_item" },
  );

  if (error) {
    throw error;
  }
}

export async function createTestAula(adminClient, token, options = {}) {
  const tecnicoId = await getTestTecnicoId(adminClient);
  const {
    dataAula = "2026-03-16",
    inicio = "18:00:00",
    fim = "20:00:00",
    itemId = SEED_IDS.itemReagente,
    qtdPlanejada = 0,
    qtdUsada = 0,
  } = options;

  const { data, error } = await adminClient
    .from("aula")
    .insert({
      id_turma: SEED_IDS.turma,
      id_lab: SEED_IDS.laboratorio,
      id_tec_criador: tecnicoId,
      data_aula: dataAula,
      inicio_aula: inicio,
      fim_aula: fim,
      observacoes: `Teste automatizado: ${token}`,
      cor_hex: "#1F6FEB",
    })
    .select("id_aula")
    .single();

  if (error || !data) {
    throw error ?? new Error("Não foi possível criar a aula de teste.");
  }

  const aulaId = data.id_aula;

  const { error: materialError } = await adminClient.from("aula_item").upsert(
    {
      id_aula: aulaId,
      id_item: itemId,
      qtd_planejada: qtdPlanejada,
      qtd_usada: qtdUsada,
    },
    { onConflict: "id_aula,id_item" },
  );

  if (materialError) {
    throw materialError;
  }

  return aulaId;
}

export async function upsertAulaItem(
  adminClient,
  { aulaId, itemId, qtdPlanejada, qtdUsada },
) {
  const { error } = await adminClient.from("aula_item").upsert(
    {
      id_aula: aulaId,
      id_item: itemId,
      qtd_planejada: qtdPlanejada,
      qtd_usada: qtdUsada,
    },
    { onConflict: "id_aula,id_item" },
  );

  if (error) {
    throw error;
  }
}

export async function getStockQuantity(adminClient, itemId) {
  const { data, error } = await adminClient
    .from("estoque_item")
    .select("quantidade_atual")
    .eq("id_estoque", SEED_IDS.estoque)
    .eq("id_item", itemId)
    .maybeSingle();

  if (error || !data) {
    throw error ?? new Error("Saldo não encontrado.");
  }

  return Number(data.quantidade_atual ?? 0);
}

export async function cleanupTestAula(adminClient, { aulaId, token }) {
  await adminClient.from("aula_item").delete().eq("id_aula", aulaId);
  await adminClient.from("movimentacao_estoque").delete().eq("id_aula", aulaId);
  await adminClient
    .from("movimentacao_estoque")
    .delete()
    .ilike("observacao", `%#${aulaId}%`);
  await adminClient
    .from("movimentacao_estoque")
    .delete()
    .ilike("observacao", `%${token}%`);
  await adminClient.from("aula").delete().eq("id_aula", aulaId);
  await resetSeedStock(adminClient);
}
