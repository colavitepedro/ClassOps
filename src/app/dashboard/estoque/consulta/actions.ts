"use server";

import { revalidatePath } from "next/cache";

import { requireTecnico } from "@/lib/auth";
import {
  asNonEmptyString,
  asOptionalString,
  asPositiveInt,
  redirectWithFeedback,
} from "@/lib/dashboard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const listPath = "/dashboard/estoque/consulta";

function revalidate() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/estoque");
  revalidatePath(listPath);
}

function resolveReturnTo(formData: FormData) {
  const raw = asOptionalString(formData.get("return_to"));
  if (!raw || !raw.startsWith(listPath)) {
    return listPath;
  }
  return raw;
}

function parsePositiveDecimal(value: FormDataEntryValue | null, field: string) {
  const parsed = Number(String(value ?? "").replace(",", "."));
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Valor inválido para ${field}.`);
  }
  return parsed;
}

async function ensureItemAllowsStockMovement(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  idItem: number,
  path: string,
) {
  const { data, error } = await supabase
    .from("item_estoque")
    .select("nome_item, tipo_controle")
    .eq("id_item", idItem)
    .maybeSingle();

  if (error || !data) {
    redirectWithFeedback(path, "error", "Item de estoque não encontrado.");
  }

  if (data.tipo_controle === "A") {
    redirectWithFeedback(
      path,
      "error",
      `O item "${data.nome_item}" é equipamento e não permite movimentação de saldo.`,
    );
  }
}

export async function updateItemEstoqueQuick(formData: FormData) {
  await requireTecnico();
  const returnTo = resolveReturnTo(formData);

  let idItem = 0;
  try {
    idItem = asPositiveInt(formData.get("id_item"), "item");
  } catch (error) {
    redirectWithFeedback(
      returnTo,
      "error",
      error instanceof Error ? error.message : "Item inválido.",
    );
  }

  const nomeItem = asNonEmptyString(formData.get("nome_item"));
  const unidadeMedida = asNonEmptyString(formData.get("unidade_medida"));

  if (!nomeItem || !unidadeMedida) {
    redirectWithFeedback(
      returnTo,
      "error",
      "Informe nome e unidade para atualizar o item.",
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("item_estoque")
    .update({
      nome_item: nomeItem,
      unidade_medida: unidadeMedida,
    })
    .eq("id_item", idItem);

  if (error) {
    redirectWithFeedback(returnTo, "error", error.message);
  }

  revalidate();
  redirectWithFeedback(returnTo, "message", "Item atualizado com sucesso.");
}

export async function deleteItemEstoqueQuick(formData: FormData) {
  await requireTecnico();
  const returnTo = resolveReturnTo(formData);

  let idItem = 0;
  try {
    idItem = asPositiveInt(formData.get("id_item"), "item");
  } catch (error) {
    redirectWithFeedback(
      returnTo,
      "error",
      error instanceof Error ? error.message : "Item inválido.",
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: item, error: itemError } = await supabase
    .from("item_estoque")
    .select("nome_item")
    .eq("id_item", idItem)
    .maybeSingle();

  if (itemError || !item) {
    redirectWithFeedback(returnTo, "error", "Item de estoque não encontrado.");
  }

  let privilegedClient: ReturnType<typeof createSupabaseAdminClient> | null = null;
  try {
    privilegedClient = createSupabaseAdminClient();
  } catch {
    privilegedClient = null;
  }

  // Prefer service-role delete to avoid RLS edge cases (ex.: movimentação feita por outro técnico/admin).
  const client = privilegedClient ?? supabase;

  const { error: movError } = await client
    .from("movimentacao_estoque")
    .delete()
    .eq("id_item", idItem);

  if (movError) {
    redirectWithFeedback(
      returnTo,
      "error",
      "Não foi possível excluir as movimentações vinculadas ao item.",
    );
  }

  const { error: aulaItemError } = await client
    .from("aula_item")
    .delete()
    .eq("id_item", idItem);

  if (aulaItemError) {
    redirectWithFeedback(
      returnTo,
      "error",
      "Não foi possível excluir vínculos do item com aulas.",
    );
  }

  const { error: estoqueItemError } = await client
    .from("estoque_item")
    .delete()
    .eq("id_item", idItem);

  if (estoqueItemError) {
    redirectWithFeedback(
      returnTo,
      "error",
      "Não foi possível excluir saldos/estoques vinculados ao item.",
    );
  }

  const { error: deleteError } = await client
    .from("item_estoque")
    .delete()
    .eq("id_item", idItem);

  if (deleteError) {
    redirectWithFeedback(
      returnTo,
      "error",
      "Não foi possível excluir o item do catálogo.",
    );
  }

  revalidate();
  redirectWithFeedback(
    returnTo,
    "message",
    `Item "${item.nome_item}" excluído com sucesso.`,
  );
}

export async function quickAdjustStock(formData: FormData) {
  await requireTecnico();
  const returnTo = resolveReturnTo(formData);

  let idLab = 0;
  let idItem = 0;
  let quantidade = 0;
  try {
    idLab = asPositiveInt(formData.get("id_lab"), "laboratório");
    idItem = asPositiveInt(formData.get("id_item"), "item");
    quantidade = parsePositiveDecimal(formData.get("qtd_movimentacao"), "quantidade");
  } catch (error) {
    redirectWithFeedback(
      returnTo,
      "error",
      error instanceof Error ? error.message : "Dados inválidos para ajuste.",
    );
  }

  const direcao = asNonEmptyString(formData.get("direcao_ajuste"));
  if (direcao !== "+" && direcao !== "-") {
    redirectWithFeedback(returnTo, "error", "Selecione a direção do ajuste.");
  }

  const observacao =
    asOptionalString(formData.get("observacao")) ??
    "Ajuste rápido pela tela de consulta de estoque.";

  const supabase = await createSupabaseServerClient();
  await ensureItemAllowsStockMovement(supabase, idItem, returnTo);

  const { error } = await supabase.rpc("register_stock_movement", {
    p_id_lab: idLab,
    p_id_item: idItem,
    p_tipo_movimentacao: "A",
    p_qtd: quantidade,
    p_direcao_ajuste: direcao,
    p_observacao: observacao,
  });

  if (error) {
    const message = error.message.toLowerCase().includes("saldo insuficiente")
      ? "Ajuste não concluído: saldo insuficiente."
      : error.message;
    redirectWithFeedback(returnTo, "error", message);
  }

  revalidate();
  redirectWithFeedback(returnTo, "message", "Ajuste registrado com sucesso.");
}
