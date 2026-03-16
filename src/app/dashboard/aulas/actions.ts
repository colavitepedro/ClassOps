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
import { resolveLookupId } from "@/lib/fk-lookup";
import { runSupabaseRpc } from "@/lib/supabase/rpc";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const listPath = "/dashboard/aulas";

type TipoControle = "A" | "B" | "C";

type AulaMaterialOperationalRow = {
  id_item: number;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: TipoControle;
  qtd_planejada: number | string;
  qtd_usada: number | string;
  qtd_sincronizada: number | string;
  saldo_atual_lab: number | string;
  divergencia: number | string;
};

type SyncAulaStockRow = {
  id_item: number;
  delta_aplicado: number | string;
  movimento_gerado: number;
  acao: string;
};

function revalidate(idAula?: number) {
  revalidatePath("/dashboard");
  revalidatePath(listPath);
  revalidatePath("/dashboard/estoque");
  revalidatePath("/dashboard/estoque/consulta");

  if (idAula) {
    revalidatePath(`${listPath}/${idAula}`);
    revalidatePath(`${listPath}/${idAula}/editar`);
  }
}

function validateTimeRange(inicio: string, fim: string, path: string) {
  if (!inicio || !fim) {
    redirectWithFeedback(path, "error", "Informe horário inicial e final.");
  }

  if (fim <= inicio) {
    redirectWithFeedback(path, "error", "Horário final deve ser maior que o inicial.");
  }
}

function monthFromDate(date: string) {
  return date.slice(0, 7);
}

function isMissingColorColumnError(message: string | undefined) {
  return (message ?? "").toLowerCase().includes("cor_hex");
}

function normalizeHexColor(value: string | null | undefined, fallback = "#111111") {
  const parsed = String(value ?? "").trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(parsed) ? parsed : fallback;
}

function aulaDetailPath(idAula: number, monthKey?: string | null) {
  if (monthKey && /^\d{4}-\d{2}$/.test(monthKey)) {
    return `${listPath}/${idAula}?mes=${monthKey}`;
  }

  return `${listPath}/${idAula}`;
}

function parseNonNegativeDecimal(value: FormDataEntryValue | null, field: string) {
  const raw = String(value ?? "").trim().replace(",", ".");
  if (!raw) {
    return 0;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`Valor inválido para ${field}.`);
  }

  return parsed;
}

function parseOptionalLookupId(value: FormDataEntryValue | null, field: string) {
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

function toNumber(value: number | string | null | undefined) {
  return Number(value ?? 0);
}

function hasPendingStockSync(rows: AulaMaterialOperationalRow[]) {
  return rows.some((row) => Math.abs(toNumber(row.divergencia)) > 0.0001);
}

function hasStockSyncHistory(rows: AulaMaterialOperationalRow[]) {
  return rows.some((row) => Math.abs(toNumber(row.qtd_sincronizada)) > 0.0001);
}

async function loadAulaMaterialRows(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  idAula: number,
) {
  const result = await runSupabaseRpc<AulaMaterialOperationalRow>(
    supabase,
    "list_aula_item_operacional",
    { p_id_aula: idAula },
  );

  if (result.error) {
    throw new Error(result.error);
  }

  return result.data;
}

async function resolveTurmaColor(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  idTurma: number,
) {
  const turmaColor = await supabase
    .from("turma")
    .select("cor_hex")
    .eq("id_turma", idTurma)
    .maybeSingle();

  if (!turmaColor.error) {
    return {
      corHex: normalizeHexColor(turmaColor.data?.cor_hex),
      warning: null as string | null,
    };
  }

  if (!isMissingColorColumnError(turmaColor.error.message)) {
    throw new Error(turmaColor.error.message);
  }

  const fallbackFromAula = await supabase
    .from("aula")
    .select("cor_hex")
    .eq("id_turma", idTurma)
    .order("id_aula", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (
    fallbackFromAula.error &&
    !isMissingColorColumnError(fallbackFromAula.error.message)
  ) {
    throw new Error(fallbackFromAula.error.message);
  }

  return {
    corHex: normalizeHexColor(fallbackFromAula.data?.cor_hex),
    warning:
      "A coluna de cor da turma ainda não está no cache do Supabase. Usando fallback de cor até aplicar as migrations pendentes.",
  };
}

function resolveCreatePath(formData: FormData) {
  const raw = asOptionalString(formData.get("return_to"));
  if (!raw || !raw.startsWith("/dashboard/aulas")) {
    return listPath;
  }
  return raw;
}

export async function createAula(formData: FormData) {
  await requireTecnico();
  const createPath = resolveCreatePath(formData);

  let idTurma: number | null = null;
  let idLab: number | null = null;
  let corHex = "#111111";
  const warnings: string[] = [];

  const dataAula = asNonEmptyString(formData.get("data_aula"));
  const inicioAula = asNonEmptyString(formData.get("inicio_aula"));
  const fimAula = asNonEmptyString(formData.get("fim_aula"));
  const observacoes = asOptionalString(formData.get("observacoes"));

  if (!dataAula) {
    redirectWithFeedback(createPath, "error", "Informe a data da aula.");
  }

  validateTimeRange(inicioAula, fimAula, createPath);

  const supabase = await createSupabaseServerClient();
  try {
    idTurma = await resolveLookupId({
      supabase,
      directValue: formData.get("id_turma"),
      lookupValue: formData.get("turma_search"),
      table: "turma",
      idColumn: "id_turma",
      labelColumn: "codigo_turma",
      fieldLabel: "turma",
    });
    idLab = await resolveLookupId({
      supabase,
      directValue: formData.get("id_lab"),
      lookupValue: formData.get("lab_search"),
      table: "laboratorio",
      idColumn: "id_lab",
      labelColumn: "nome_lab",
      fieldLabel: "laboratório",
    });
  } catch (error) {
    redirectWithFeedback(
      createPath,
      "error",
      error instanceof Error ? error.message : "Turma/laboratório inválido.",
    );
  }

  if (!idTurma || !idLab) {
    redirectWithFeedback(createPath, "error", "Informe turma e laboratório.");
  }

  try {
    const turmaColor = await resolveTurmaColor(supabase, idTurma);
    corHex = turmaColor.corHex;
    if (turmaColor.warning) {
      warnings.push(turmaColor.warning);
    }
  } catch (error) {
    redirectWithFeedback(
      createPath,
      "error",
      error instanceof Error ? error.message : "Não foi possível identificar a cor da turma.",
    );
  }

  const payloadWithColor = {
    id_turma: idTurma,
    id_lab: idLab,
    data_aula: dataAula,
    inicio_aula: inicioAula,
    fim_aula: fimAula,
    cor_hex: corHex,
    observacoes,
  };
  const payloadWithoutColor = {
    id_turma: idTurma,
    id_lab: idLab,
    data_aula: dataAula,
    inicio_aula: inicioAula,
    fim_aula: fimAula,
    observacoes,
  };

  let { error } = await supabase.from("aula").insert(payloadWithColor);

  if (error && isMissingColorColumnError(error.message)) {
    const fallback = await supabase.from("aula").insert(payloadWithoutColor);
    error = fallback.error;
    warnings.push(
      "Aula criada sem cor porque a coluna cor_hex ainda não está no cache do Supabase. Aplique as migrations pendentes.",
    );
  }

  if (error) {
    redirectWithFeedback(createPath, "error", error.message);
  }

  revalidate();
  const targetMonth = monthFromDate(dataAula);
  redirectWithFeedback(
    `${listPath}?mes=${targetMonth}`,
    "message",
    warnings.length
      ? `Aula cadastrada com sucesso. ${warnings.join(" ")}`
      : "Aula cadastrada com sucesso.",
  );
}

export async function updateAula(formData: FormData) {
  await requireTecnico();

  let idAula = 0;
  let idTurma: number | null = null;
  let idLab: number | null = null;
  let corHex = "#111111";
  const warnings: string[] = [];

  try {
    idAula = asPositiveInt(formData.get("id_aula"), "aula");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Dados da aula inválidos.",
    );
  }

  const dataAula = asNonEmptyString(formData.get("data_aula"));
  const inicioAula = asNonEmptyString(formData.get("inicio_aula"));
  const fimAula = asNonEmptyString(formData.get("fim_aula"));
  const observacoes = asOptionalString(formData.get("observacoes"));
  const editPath = `${listPath}/${idAula}/editar`;

  if (!dataAula) {
    redirectWithFeedback(editPath, "error", "Informe a data da aula.");
  }

  validateTimeRange(inicioAula, fimAula, editPath);

  const supabase = await createSupabaseServerClient();
  try {
    idTurma = await resolveLookupId({
      supabase,
      directValue: formData.get("id_turma"),
      lookupValue: formData.get("turma_search"),
      table: "turma",
      idColumn: "id_turma",
      labelColumn: "codigo_turma",
      fieldLabel: "turma",
    });
    idLab = await resolveLookupId({
      supabase,
      directValue: formData.get("id_lab"),
      lookupValue: formData.get("lab_search"),
      table: "laboratorio",
      idColumn: "id_lab",
      labelColumn: "nome_lab",
      fieldLabel: "laboratório",
    });
  } catch (error) {
    redirectWithFeedback(
      editPath,
      "error",
      error instanceof Error ? error.message : "Turma/laboratório inválido.",
    );
  }

  if (!idTurma || !idLab) {
    redirectWithFeedback(editPath, "error", "Informe turma e laboratório.");
  }

  const { data: currentAula, error: currentError } = await supabase
    .from("aula")
    .select("id_lab")
    .eq("id_aula", idAula)
    .maybeSingle();

  if (currentError || !currentAula) {
    redirectWithFeedback(editPath, "error", "Aula não encontrada.");
  }

  if (currentAula.id_lab !== idLab) {
    try {
      const materialRows = await loadAulaMaterialRows(supabase, idAula);
      if (hasPendingStockSync(materialRows) || hasStockSyncHistory(materialRows)) {
        redirectWithFeedback(
          editPath,
          "error",
          "Não é possível trocar o laboratório de uma aula com histórico ou pendência de sincronização de estoque.",
        );
      }
    } catch (error) {
      redirectWithFeedback(
        editPath,
        "error",
        error instanceof Error ? error.message : "Não foi possível validar o estado de estoque da aula.",
      );
    }
  }

  try {
    const turmaColor = await resolveTurmaColor(supabase, idTurma);
    corHex = turmaColor.corHex;
    if (turmaColor.warning) {
      warnings.push(turmaColor.warning);
    }
  } catch (error) {
    redirectWithFeedback(
      editPath,
      "error",
      error instanceof Error ? error.message : "Não foi possível identificar a cor da turma.",
    );
  }

  const payloadWithColor = {
    id_turma: idTurma,
    id_lab: idLab,
    data_aula: dataAula,
    inicio_aula: inicioAula,
    fim_aula: fimAula,
    cor_hex: corHex,
    observacoes,
  };
  const payloadWithoutColor = {
    id_turma: idTurma,
    id_lab: idLab,
    data_aula: dataAula,
    inicio_aula: inicioAula,
    fim_aula: fimAula,
    observacoes,
  };

  let { error } = await supabase
    .from("aula")
    .update(payloadWithColor)
    .eq("id_aula", idAula);

  if (error && isMissingColorColumnError(error.message)) {
    const fallback = await supabase
      .from("aula")
      .update(payloadWithoutColor)
      .eq("id_aula", idAula);
    error = fallback.error;
    warnings.push(
      "Aula atualizada sem cor porque a coluna cor_hex ainda não está no cache do Supabase. Aplique as migrations pendentes.",
    );
  }

  if (error) {
    redirectWithFeedback(editPath, "error", error.message);
  }

  revalidate(idAula);
  const targetMonth = monthFromDate(dataAula);
  redirectWithFeedback(
    `${listPath}?mes=${targetMonth}`,
    "message",
    warnings.length
      ? `Aula atualizada com sucesso. ${warnings.join(" ")}`
      : "Aula atualizada com sucesso.",
  );
}

export async function saveAulaMateriais(formData: FormData) {
  await requireTecnico();

  let idAula = 0;
  try {
    idAula = asPositiveInt(formData.get("id_aula"), "aula");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Aula inválida.",
    );
  }

  const monthKey = asOptionalString(formData.get("mes"));
  const redirectPath = aulaDetailPath(idAula, monthKey);
  const rawItemIds = formData.getAll("id_item[]");
  const rawQtdPlanejada = formData.getAll("qtd_planejada[]");
  const rawQtdUsada = formData.getAll("qtd_usada[]");

  if (
    rawItemIds.length !== rawQtdPlanejada.length ||
    rawItemIds.length !== rawQtdUsada.length
  ) {
    redirectWithFeedback(
      redirectPath,
      "error",
      "Os dados de materiais da aula chegaram incompletos.",
    );
  }

  const parsedRows: Array<{
    id_item: number;
    qtd_planejada: number;
    qtd_usada: number;
  }> = [];
  const seenItems = new Set<number>();

  try {
    rawItemIds.forEach((rawItemId, index) => {
      const qtdPlanejada = parseNonNegativeDecimal(
        rawQtdPlanejada[index] ?? null,
        `quantidade planejada da linha ${index + 1}`,
      );
      const qtdUsada = parseNonNegativeDecimal(
        rawQtdUsada[index] ?? null,
        `quantidade usada da linha ${index + 1}`,
      );
      const itemId = parseOptionalLookupId(rawItemId, "item");

      if (!itemId) {
        if (qtdPlanejada === 0 && qtdUsada === 0) {
          return;
        }

        throw new Error(`Selecione um item válido na linha ${index + 1}.`);
      }

      if (seenItems.has(itemId)) {
        throw new Error("Não repita o mesmo item mais de uma vez na aula.");
      }

      seenItems.add(itemId);
      parsedRows.push({
        id_item: itemId,
        qtd_planejada: qtdPlanejada,
        qtd_usada: qtdUsada,
      });
    });
  } catch (error) {
    redirectWithFeedback(
      redirectPath,
      "error",
      error instanceof Error ? error.message : "Dados de materiais inválidos.",
    );
  }

  if (parsedRows.length === 0) {
    redirectWithFeedback(
      redirectPath,
      "message",
      "Nenhum material foi alterado nesta aula.",
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: aula, error: aulaError } = await supabase
    .from("aula")
    .select("id_lab")
    .eq("id_aula", idAula)
    .maybeSingle();

  if (aulaError || !aula) {
    redirectWithFeedback(
      redirectPath,
      "error",
      aulaError?.message ?? "Não foi possível identificar o laboratório da aula.",
    );
  }

  const itemIds = parsedRows.map((row) => row.id_item);
  const { data: items, error: itemError } = await supabase
    .from("item_estoque")
    .select("id_item, nome_item, tipo_controle, id_lab")
    .in("id_item", itemIds);

  if (itemError || !items) {
    redirectWithFeedback(
      redirectPath,
      "error",
      itemError?.message ?? "Não foi possível validar os itens informados.",
    );
  }

  const itemMap = new Map(items.map((item) => [item.id_item, item]));
  for (const row of parsedRows) {
    const item = itemMap.get(row.id_item);
    if (!item) {
      redirectWithFeedback(
        redirectPath,
        "error",
        `O item #${row.id_item} não foi encontrado.`,
      );
    }

    if (item.id_lab !== aula.id_lab) {
      redirectWithFeedback(
        redirectPath,
        "error",
        `O item "${item.nome_item}" pertence a outro laboratório e não pode ser vinculado a esta aula.`,
      );
    }

    if (item.tipo_controle === "A" && (row.qtd_planejada > 0 || row.qtd_usada > 0)) {
      redirectWithFeedback(
        redirectPath,
        "error",
        `O item "${item.nome_item}" é equipamento e não pode entrar na grade de consumo da aula.`,
      );
    }
  }

  const { error } = await supabase.from("aula_item").upsert(
    parsedRows.map((row) => ({
      id_aula: idAula,
      id_item: row.id_item,
      qtd_planejada: row.qtd_planejada,
      qtd_usada: row.qtd_usada,
    })),
    { onConflict: "id_aula,id_item" },
  );

  if (error) {
    redirectWithFeedback(redirectPath, "error", error.message);
  }

  revalidate(idAula);
  redirectWithFeedback(
    redirectPath,
    "message",
    "Materiais da aula salvos. O estoque só será alterado ao sincronizar.",
  );
}

export async function syncAulaStockUsage(formData: FormData) {
  await requireTecnico();

  let idAula = 0;
  try {
    idAula = asPositiveInt(formData.get("id_aula"), "aula");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Aula inválida.",
    );
  }

  const monthKey = asOptionalString(formData.get("mes"));
  const redirectPath = aulaDetailPath(idAula, monthKey);
  const supabase = await createSupabaseServerClient();

  const result = await runSupabaseRpc<SyncAulaStockRow>(
    supabase,
    "sync_aula_stock_usage",
    { p_id_aula: idAula },
  );

  if (result.error) {
    const message = result.error.toLowerCase().includes("saldo insuficiente")
      ? "Sincronização não concluída: saldo insuficiente para aplicar o consumo desta aula."
      : result.error;
    redirectWithFeedback(redirectPath, "error", message);
  }

  revalidate(idAula);
  redirectWithFeedback(
    redirectPath,
    "message",
    result.data.length > 0
      ? `Estoque sincronizado com sucesso. ${result.data.length} movimentação(ões) gerada(s).`
      : "Nenhuma pendência de estoque foi encontrada para esta aula.",
  );
}

export async function deleteAula(formData: FormData) {
  await requireTecnico();

  let idAula = 0;
  try {
    idAula = asPositiveInt(formData.get("id_aula"), "aula");
  } catch (error) {
    redirectWithFeedback(
      listPath,
      "error",
      error instanceof Error ? error.message : "Aula inválida.",
    );
  }

  const monthKeyRaw = asOptionalString(formData.get("mes"));
  const monthKey =
    monthKeyRaw && /^\d{4}-\d{2}$/.test(monthKeyRaw) ? monthKeyRaw : null;
  const redirectPath = monthKey ? `${listPath}?mes=${monthKey}` : listPath;

  const supabase = await createSupabaseServerClient();
  try {
    const materialRows = await loadAulaMaterialRows(supabase, idAula);
    if (hasPendingStockSync(materialRows)) {
      redirectWithFeedback(
        redirectPath,
        "error",
        "Sincronize ou zere os materiais pendentes antes de excluir a aula.",
      );
    }
  } catch (error) {
    redirectWithFeedback(
      redirectPath,
      "error",
      error instanceof Error ? error.message : "Não foi possível validar os materiais da aula.",
    );
  }

  const { error } = await supabase.from("aula").delete().eq("id_aula", idAula);

  if (error) {
    redirectWithFeedback(
      redirectPath,
      "error",
      "Não foi possível excluir. Verifique registros vinculados.",
    );
  }

  revalidate();
  redirectWithFeedback(
    redirectPath,
    "message",
    "Aula excluída com sucesso. Movimentações de estoque foram mantidas no histórico.",
  );
}
