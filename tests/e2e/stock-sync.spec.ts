import { expect, test } from "@playwright/test";

import {
  cleanupTestAula,
  createTestAula,
  getLocalClients,
  getStockQuantity,
  makeTestToken,
  SEED_IDS,
  TEST_USER,
} from "../helpers/local-classops.mjs";

async function login(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(TEST_USER.email);
  await page.locator('input[name="password"]').fill(TEST_USER.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test("sincroniza materiais de uma aula pela interface", async ({ page }) => {
  const { admin } = await getLocalClients();
  const token = makeTestToken("e2e-sync");
  const aulaId = await createTestAula(admin, token);

  try {
    await login(page);
    await page.goto(`/dashboard/aulas/${aulaId}`);

    await page.locator('input[name="qtd_planejada[]"]').first().fill("8");
    await page.locator('input[name="qtd_usada[]"]').first().fill("6");
    await page.getByRole("button", { name: "Salvar materiais da aula" }).click();
    await expect(page.getByText("Materiais da aula salvos")).toBeVisible();

    await page.getByRole("button", { name: "Sincronizar estoque desta aula" }).click();
    await expect(page.getByText("Estoque sincronizado com sucesso")).toBeVisible();
    await expect(page.getByText("Sincronização da aula")).toBeVisible();

    const saldo = await getStockQuantity(admin, SEED_IDS.itemReagente);
    expect(saldo).toBe(94);
  } finally {
    await cleanupTestAula(admin, { aulaId, token });
  }
});

test("exclui aula reconciliada sem perder o histórico de estoque", async ({ page }) => {
  const { admin } = await getLocalClients();
  const token = makeTestToken("e2e-delete");
  const aulaId = await createTestAula(admin, token);

  try {
    await login(page);
    await page.goto(`/dashboard/aulas/${aulaId}`);

    await page.locator('input[name="qtd_planejada[]"]').first().fill("5");
    await page.locator('input[name="qtd_usada[]"]').first().fill("5");
    await page.getByRole("button", { name: "Salvar materiais da aula" }).click();
    await expect(page.getByText("Materiais da aula salvos")).toBeVisible();

    await page.getByRole("button", { name: "Sincronizar estoque desta aula" }).click();
    await expect(page.getByText("Estoque sincronizado com sucesso")).toBeVisible();

    await page.getByRole("button", { name: /^Excluir$/ }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Excluir" })
      .click();

    await expect(page).toHaveURL(/\/dashboard\/aulas/);
    await expect(page.getByText("Aula excluída com sucesso")).toBeVisible();

    const { data, error } = await admin
      .from("movimentacao_estoque")
      .select("id_aula, aula_snapshot")
      .ilike("observacao", `%#${aulaId}%`);

    expect(error).toBeNull();
    expect(data?.length ?? 0).toBeGreaterThan(0);
    expect(data?.[0]?.id_aula ?? null).toBeNull();
    expect(data?.[0]?.aula_snapshot).toBeTruthy();
  } finally {
    await cleanupTestAula(admin, { aulaId, token });
  }
});
