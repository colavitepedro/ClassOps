import assert from "node:assert/strict";
import test from "node:test";

import {
  cleanupTestAula,
  createTestAula,
  getLocalClients,
  getStockQuantity,
  makeTestToken,
  resetSeedStock,
  SEED_IDS,
  signInAsTestUser,
  upsertAulaItem,
} from "../helpers/local-classops.mjs";

let adminClient;
let authClient;

async function withScenario(factory, run) {
  const token = makeTestToken("sync");
  const aulaId = await factory(token);

  try {
    await run({ aulaId, token });
  } finally {
    await cleanupTestAula(adminClient, { aulaId, token });
  }
}

test.before(async () => {
  const clients = await getLocalClients();
  adminClient = clients.admin;
  authClient = clients.anon;
  await signInAsTestUser(authClient);
  await resetSeedStock(adminClient);
});

test.after(async () => {
  if (authClient) {
    await authClient.auth.signOut();
  }
});

test("sincroniza baixa de estoque e mantém idempotência", async () => {
  await withScenario(
    (token) => createTestAula(adminClient, token),
    async ({ aulaId }) => {
      await upsertAulaItem(adminClient, {
        aulaId,
        itemId: SEED_IDS.itemReagente,
        qtdPlanejada: 8,
        qtdUsada: 6,
      });

      const sync1 = await authClient.rpc("sync_aula_stock_usage", {
        p_id_aula: aulaId,
      });

      assert.equal(sync1.error, null);
      assert.equal(sync1.data.length, 1);
      assert.equal(Number(sync1.data[0].delta_aplicado), 6);
      assert.equal(sync1.data[0].acao, "saida");
      assert.equal(await getStockQuantity(adminClient, SEED_IDS.itemReagente), 94);

      const sync2 = await authClient.rpc("sync_aula_stock_usage", {
        p_id_aula: aulaId,
      });

      assert.equal(sync2.error, null);
      assert.equal(sync2.data.length, 0);
      assert.equal(await getStockQuantity(adminClient, SEED_IDS.itemReagente), 94);
    },
  );
});

test("movimentação manual não entra no delta da sincronização", async () => {
  await withScenario(
    (token) => createTestAula(adminClient, token),
    async ({ aulaId, token }) => {
      await upsertAulaItem(adminClient, {
        aulaId,
        itemId: SEED_IDS.itemReagente,
        qtdPlanejada: 4,
        qtdUsada: 4,
      });

      const firstSync = await authClient.rpc("sync_aula_stock_usage", {
        p_id_aula: aulaId,
      });

      assert.equal(firstSync.error, null);
      assert.equal(await getStockQuantity(adminClient, SEED_IDS.itemReagente), 96);

      const manualMovement = await authClient.rpc("register_stock_movement", {
        p_id_lab: SEED_IDS.laboratorio,
        p_id_item: SEED_IDS.itemReagente,
        p_tipo_movimentacao: "S",
        p_qtd: 1,
        p_id_aula: aulaId,
        p_observacao: `Manual ${token}`,
      });

      assert.equal(manualMovement.error, null);
      assert.equal(await getStockQuantity(adminClient, SEED_IDS.itemReagente), 95);

      await upsertAulaItem(adminClient, {
        aulaId,
        itemId: SEED_IDS.itemReagente,
        qtdPlanejada: 7,
        qtdUsada: 7,
      });

      const secondSync = await authClient.rpc("sync_aula_stock_usage", {
        p_id_aula: aulaId,
      });

      assert.equal(secondSync.error, null);
      assert.equal(secondSync.data.length, 1);
      assert.equal(Number(secondSync.data[0].delta_aplicado), 3);
      assert.equal(await getStockQuantity(adminClient, SEED_IDS.itemReagente), 92);

      await upsertAulaItem(adminClient, {
        aulaId,
        itemId: SEED_IDS.itemReagente,
        qtdPlanejada: 2,
        qtdUsada: 2,
      });

      const compensationSync = await authClient.rpc("sync_aula_stock_usage", {
        p_id_aula: aulaId,
      });

      assert.equal(compensationSync.error, null);
      assert.equal(compensationSync.data.length, 1);
      assert.equal(compensationSync.data[0].acao, "compensacao");
      assert.equal(await getStockQuantity(adminClient, SEED_IDS.itemReagente), 97);
    },
  );
});

test("bloqueia sincronização para equipamento", async () => {
  await withScenario(
    (token) =>
      createTestAula(adminClient, token, {
        itemId: SEED_IDS.itemEquipamento,
        qtdPlanejada: 1,
        qtdUsada: 1,
      }),
    async ({ aulaId }) => {
      const result = await authClient.rpc("sync_aula_stock_usage", {
        p_id_aula: aulaId,
      });

      assert.ok(result.error);
      assert.match(result.error.message, /equipamento/i);
    },
  );
});

test("bloqueia exclusão com pendência e preserva snapshot após exclusão reconciliada", async () => {
  await withScenario(
    (token) => createTestAula(adminClient, token),
    async ({ aulaId }) => {
      await upsertAulaItem(adminClient, {
        aulaId,
        itemId: SEED_IDS.itemReagente,
        qtdPlanejada: 5,
        qtdUsada: 5,
      });

      const pendingDelete = await authClient.from("aula").delete().eq("id_aula", aulaId);
      assert.ok(pendingDelete.error);
      assert.match(pendingDelete.error.message, /sincron/i);

      const sync = await authClient.rpc("sync_aula_stock_usage", {
        p_id_aula: aulaId,
      });
      assert.equal(sync.error, null);

      const finalDelete = await authClient.from("aula").delete().eq("id_aula", aulaId);
      assert.equal(finalDelete.error, null);

      const { data: movements, error } = await adminClient
        .from("movimentacao_estoque")
        .select("id_aula, aula_snapshot, origem_movimentacao, observacao")
        .ilike("observacao", `%#${aulaId}%`);

      assert.equal(error, null);
      assert.ok(movements.length >= 1);
      assert.equal(movements[0].id_aula, null);
      assert.equal(movements[0].origem_movimentacao, "aula_sync");
      assert.ok(movements[0].aula_snapshot);
    },
  );
});
