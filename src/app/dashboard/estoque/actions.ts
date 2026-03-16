"use server";

import { revalidatePath } from "next/cache";

import { requireTecnico } from "@/lib/auth";
import {
  asNonEmptyString,
  asOptionalString,
  asPositiveInt,
  parseIdTokenFromLookup,
  redirectWithFeedback,
} from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const listPath = "/dashboard/estoque";

function revalidate() {
  revalidatePath("/dashboard");
  revalidatePath(listPath);
  revalidatePath("/dashboard/estoque/consulta");
  revalidatePath("/dashboard/estoque/adicionar/equipamento");
  revalidatePath("/dashboard/estoque/adicionar/reagente");
  revalidatePath("/dashboard/estoque/adicionar/consumivel");
}

function resolveReturnTo(formData: FormData, fallback = listPath) {
  const raw = asOptionalString(formData.get("return_to"));
  if (!raw || !raw.startsWith("/dashboard/estoque")) {
    return fallback;
  }
  return raw;
}

function parseTipoControle(value: FormDataEntryValue | null) {
  const tipo = asNonEmptyString(value).toUpperCase();
  if (tipo !== "A" && tipo !== "B" && tipo !== "C") {
    throw new Error("Tipo de controle inválido.");
  }
  return tipo as "A" | "B" | "C";
}

function parseTipoMovimentacao(value: FormDataEntryValue | null) {
  const tipo = asNonEmptyString(value).toUpperCase();
  if (tipo !== "E" && tipo !== "S" && tipo !== "A") {
    throw new Error("Tipo de movimentação inválido.");
  }
  return tipo as "E" | "S" | "A";
}

function parsePositiveDecimal(value: FormDataEntryValue | null, field: string) {
  const parsed = Number(String(value ?? "").replace(",", "."));
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Valor inválido para ${field}.`);
  }
  return parsed;
}

function parseOptionalDate(value: FormDataEntryValue | null) {
  const date = asOptionalString(value);
  if (!date) {
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Data inválida.");
  }
  return date;
}

function parseOptionalDirection(value: FormDataEntryValue | null) {
  const direction = asOptionalString(value);
  if (!direction) {
    return null;
  }
  if (direction !== "+" && direction !== "-") {
    throw new Error("Direção de ajuste inválida.");
  }
  return direction;
}

function parseOptionalId(value: FormDataEntryValue | null, field: string) {
  const raw = asOptionalString(value);
  if (!raw) {
    return null;
  }

  if (/^\d+$/.test(raw)) {
    return asPositiveInt(raw, field);
  }

  const tokenId = parseIdTokenFromLookup(raw);
  if (tokenId) {
    return tokenId;
  }

  throw new Error(`Valor inválido para ${field}.`);
}

async function resolveLaboratorioIdFromForm(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  formData: FormData,
) {
  const explicitId = parseOptionalId(formData.get("id_lab"), "laboratório");
  if (explicitId) {
    return explicitId;
  }

  const labLookup = asOptionalString(formData.get("lab_search"));
  if (!labLookup) {
    throw new Error("Informe o laboratório.");
  }

  const idFromToken = parseIdTokenFromLookup(labLookup);
  if (idFromToken) {
    const { data, error } = await supabase
      .from("laboratorio")
      .select("id_lab")
      .eq("id_lab", idFromToken)
      .maybeSingle();

    if (error) {
      throw new Error("Não foi possível validar o laboratório informado.");
    }

    if (data) {
      return data.id_lab;
    }
  }

  const { data: exactData, error: exactError } = await supabase
    .from("laboratorio")
    .select("id_lab")
    .ilike("nome_lab", labLookup)
    .limit(2);

  if (exactError) {
    throw new Error(exactError.message);
  }

  const exactLab = exactData?.[0];
  if (exactLab && (exactData?.length ?? 0) === 1) {
    return exactLab.id_lab;
  }

  const { data: partialData, error: partialError } = await supabase
    .from("laboratorio")
    .select("id_lab")
    .ilike("nome_lab", `%${labLookup}%`)
    .limit(2);

  if (partialError) {
    throw new Error(partialError.message);
  }

  const partialLab = partialData?.[0];
  if (partialLab && (partialData?.length ?? 0) === 1) {
    return partialLab.id_lab;
  }

  if ((exactData?.length ?? 0) > 1 || (partialData?.length ?? 0) > 1) {
    throw new Error("Mais de um laboratório encontrado. Selecione uma opção sugerida.");
  }

  throw new Error("Laboratório não encontrado. Digite e selecione uma opção da lista.");
}

async function resolveItemIdFromForm(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  formData: FormData,
  idLab: number,
) {
  const explicitId = parseOptionalId(formData.get("id_item"), "item");
  if (explicitId) {
    const { data, error } = await supabase
      .from("item_estoque")
      .select("id_item")
      .eq("id_item", explicitId)
      .eq("id_lab", idLab)
      .maybeSingle();

    if (error) {
      throw new Error("Não foi possível validar o item informado.");
    }

    if (data) {
      return data.id_item;
    }

    throw new Error("O item informado não pertence ao laboratório selecionado.");
  }

  const itemLookup = asOptionalString(formData.get("item_search"));
  if (!itemLookup) {
    throw new Error("Informe o item.");
  }

  const idFromToken = parseIdTokenFromLookup(itemLookup);
  if (idFromToken) {
    const { data, error } = await supabase
      .from("item_estoque")
      .select("id_item")
      .eq("id_item", idFromToken)
      .eq("id_lab", idLab)
      .maybeSingle();

    if (error) {
      throw new Error("Não foi possível validar o item informado.");
    }

    if (data) {
      return data.id_item;
    }
  }

  const { data: exactData, error: exactError } = await supabase
    .from("item_estoque")
    .select("id_item")
    .eq("id_lab", idLab)
    .ilike("nome_item", itemLookup)
    .limit(2);

  if (exactError) {
    throw new Error(exactError.message);
  }

  const exactItem = exactData?.[0];
  if (exactItem && (exactData?.length ?? 0) === 1) {
    return exactItem.id_item;
  }

  const { data: partialData, error: partialError } = await supabase
    .from("item_estoque")
    .select("id_item")
    .eq("id_lab", idLab)
    .ilike("nome_item", `%${itemLookup}%`)
    .limit(2);

  if (partialError) {
    throw new Error(partialError.message);
  }

  const partialItem = partialData?.[0];
  if (partialItem && (partialData?.length ?? 0) === 1) {
    return partialItem.id_item;
  }

  if ((exactData?.length ?? 0) > 1 || (partialData?.length ?? 0) > 1) {
    throw new Error("Mais de um item encontrado. Selecione uma opção sugerida.");
  }

  throw new Error("Item não encontrado. Digite e selecione uma opção da lista.");
}

async function ensureItemAllowsStockMovement(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  idItem: number,
  idLab: number,
  path: string,
) {
  const { data, error } = await supabase
    .from("item_estoque")
    .select("nome_item, tipo_controle, id_lab")
    .eq("id_item", idItem)
    .maybeSingle();

  if (error || !data) {
    redirectWithFeedback(path, "error", "Item de estoque não encontrado.");
  }

  if (data.id_lab !== idLab) {
    redirectWithFeedback(
      path,
      "error",
      `O item "${data.nome_item}" pertence a outro laboratório e não pode ser usado neste contexto.`,
    );
  }

  if (data.tipo_controle === "A") {
    redirectWithFeedback(
      path,
      "error",
      `O item "${data.nome_item}" é equipamento e não permite movimentação de saldo.`,
    );
  }
}

export async function createItemEstoque(formData: FormData) {
  await requireTecnico();
  const returnTo = resolveReturnTo(formData, listPath);

  const nomeItem = asNonEmptyString(formData.get("nome_item"));
  const unidadeMedida = asNonEmptyString(formData.get("unidade_medida"));

  let tipoControle: "A" | "B" | "C" = "C";
  let dataCompra: string | null = null;
  let dataValidade: string | null = null;

  try {
    tipoControle = parseTipoControle(formData.get("tipo_controle"));
    dataCompra = parseOptionalDate(formData.get("data_compra"));
    dataValidade = parseOptionalDate(formData.get("data_validade"));
  } catch (error) {
    redirectWithFeedback(
      returnTo,
      "error",
      error instanceof Error ? error.message : "Dados do item inválidos.",
    );
  }

  if (!nomeItem || !unidadeMedida) {
    redirectWithFeedback(returnTo, "error", "Informe nome e unidade do item.");
  }

  const numPatrimonio = asOptionalString(formData.get("num_patrimonio"));
  const modelo = asOptionalString(formData.get("modelo"));
  const fabricante = asOptionalString(formData.get("fabricante"));
  const status = asOptionalString(formData.get("status"));

  const formaFisica = asOptionalString(formData.get("forma_fisica"));
  const risco = asOptionalString(formData.get("risco"));
  const ncm = asOptionalString(formData.get("ncm"));
  const cas = asOptionalString(formData.get("cas"));

  const tipoConsumivel = asOptionalString(formData.get("tipo_consumivel"));
  const descartavel = String(formData.get("descartavel") ?? "") === "on";

  const supabase = await createSupabaseServerClient();
  let idLab = 0;
  try {
    idLab = await resolveLaboratorioIdFromForm(supabase, formData);
  } catch (error) {
    redirectWithFeedback(
      returnTo,
      "error",
      error instanceof Error ? error.message : "Informe um laboratório válido.",
    );
  }

  const { error } = await supabase.rpc("create_item_estoque_full", {
    p_id_lab: idLab,
    p_nome_item: nomeItem,
    p_unidade_medida: unidadeMedida,
    p_tipo_controle: tipoControle,
    p_data_compra: dataCompra ?? undefined,
    p_modelo: modelo ?? undefined,
    p_fabricante: fabricante ?? undefined,
    p_status: status ?? undefined,
    p_num_patrimonio: numPatrimonio ?? undefined,
    p_forma_fisica: formaFisica ?? undefined,
    p_risco: risco ?? undefined,
    p_data_validade: dataValidade ?? undefined,
    p_ncm: ncm ?? undefined,
    p_cas: cas ?? undefined,
    p_tipo_consumivel: tipoConsumivel ?? undefined,
    p_descartavel: descartavel,
  });

  if (error) {
    redirectWithFeedback(returnTo, "error", error.message);
  }

  revalidate();
  redirectWithFeedback(returnTo, "message", "Item de estoque criado com sucesso.");
}

export async function registerMovimentacaoEstoque(formData: FormData) {
  await requireTecnico();
  const returnTo = resolveReturnTo(
    formData,
    "/dashboard/estoque?tab=overview",
  );

  let quantidade = 0;
  let tipoMovimentacao: "E" | "S" | "A" = "E";

  try {
    quantidade = parsePositiveDecimal(formData.get("qtd_movimentacao"), "quantidade");
    tipoMovimentacao = parseTipoMovimentacao(formData.get("tipo_movimentacao"));
  } catch (error) {
    redirectWithFeedback(
      returnTo,
      "error",
      error instanceof Error ? error.message : "Dados da movimentação inválidos.",
    );
  }

  const direcaoAjusteRaw = parseOptionalDirection(formData.get("direcao_ajuste"));
  const direcaoAjuste = tipoMovimentacao === "A" ? direcaoAjusteRaw : null;
  if (tipoMovimentacao === "A" && !direcaoAjuste) {
    redirectWithFeedback(returnTo, "error", "Ajuste exige direção + ou -.");
  }

  let idAula: number | null = null;
  try {
    idAula = parseOptionalId(formData.get("id_aula"), "aula");
  } catch (error) {
    redirectWithFeedback(
      returnTo,
      "error",
      error instanceof Error ? error.message : "Aula inválida.",
    );
  }

  const observacao = asOptionalString(formData.get("observacao"));

  const supabase = await createSupabaseServerClient();
  let idLab = 0;
  let idItem = 0;
  try {
    idLab = await resolveLaboratorioIdFromForm(supabase, formData);
    idItem = await resolveItemIdFromForm(supabase, formData, idLab);
  } catch (error) {
    redirectWithFeedback(
      returnTo,
      "error",
      error instanceof Error ? error.message : "Não foi possível identificar laboratório/item.",
    );
  }

  await ensureItemAllowsStockMovement(supabase, idItem, idLab, returnTo);

  const { error } = await supabase.rpc("register_stock_movement", {
    p_id_lab: idLab,
    p_id_item: idItem,
    p_tipo_movimentacao: tipoMovimentacao,
    p_qtd: quantidade,
    p_direcao_ajuste: direcaoAjuste ?? undefined,
    p_id_aula: idAula ?? undefined,
    p_observacao: observacao ?? undefined,
  });

  if (error) {
    const message = error.message.toLowerCase().includes("saldo insuficiente")
      ? "Movimentação não concluída: saldo insuficiente para saída/ajuste."
      : error.message;
    redirectWithFeedback(returnTo, "error", message);
  }

  revalidate();
  redirectWithFeedback(returnTo, "message", "Movimentação registrada com sucesso.");
}
