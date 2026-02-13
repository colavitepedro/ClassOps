"use server";

import { revalidatePath } from "next/cache";

import { requireTecnico } from "@/lib/auth";
import {
  asNonEmptyString,
  asOptionalString,
  asPositiveInt,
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
  return asPositiveInt(raw, field);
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
  const { error } = await supabase.rpc("create_item_estoque_full", {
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

  let idLab = 0;
  let idItem = 0;
  let quantidade = 0;
  let tipoMovimentacao: "E" | "S" | "A" = "E";

  try {
    idLab = asPositiveInt(formData.get("id_lab"), "laboratório");
    idItem = asPositiveInt(formData.get("id_item"), "item");
    quantidade = parsePositiveDecimal(formData.get("qtd_movimentacao"), "quantidade");
    tipoMovimentacao = parseTipoMovimentacao(formData.get("tipo_movimentacao"));
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Dados da movimentação inválidos.",
    );
  }

  const direcaoAjusteRaw = parseOptionalDirection(formData.get("direcao_ajuste"));
  const direcaoAjuste = tipoMovimentacao === "A" ? direcaoAjusteRaw : null;
  if (tipoMovimentacao === "A" && !direcaoAjuste) {
    redirectWithFeedback(listPath, "error", "Ajuste exige direção + ou -.");
  }

  let idAula: number | null = null;
  try {
    idAula = parseOptionalId(formData.get("id_aula"), "aula");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Aula inválida.",
    );
  }

  const observacao = asOptionalString(formData.get("observacao"));

  const supabase = await createSupabaseServerClient();
  await ensureItemAllowsStockMovement(supabase, idItem, listPath);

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
    redirectWithFeedback(listPath, "error", message);
  }

  revalidate();
  redirectWithFeedback(listPath, "message", "Movimentação registrada com sucesso.");
}
