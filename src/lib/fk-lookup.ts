import { asOptionalString, asPositiveInt, parseIdTokenFromLookup } from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SupabaseClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

type LookupTable =
  | "curso"
  | "disciplina"
  | "professor"
  | "tecnico"
  | "turma"
  | "laboratorio"
  | "item_estoque";

type LookupIdColumnByTable = {
  curso: "id_curso";
  disciplina: "id_disciplina";
  professor: "id_prof";
  tecnico: "id_tec";
  turma: "id_turma";
  laboratorio: "id_lab";
  item_estoque: "id_item";
};

type LookupLabelColumnByTable = {
  curso: "nome";
  disciplina: "nome";
  professor: "nome";
  tecnico: "nome_tec";
  turma: "codigo_turma";
  laboratorio: "nome_lab";
  item_estoque: "nome_item";
};

type ResolveLookupIdOptions<TTable extends LookupTable = LookupTable> = {
  supabase: SupabaseClient;
  directValue?: FormDataEntryValue | null;
  lookupValue?: FormDataEntryValue | null;
  table: TTable;
  idColumn: LookupIdColumnByTable[TTable];
  labelColumn?: LookupLabelColumnByTable[TTable];
  fieldLabel: string;
  required?: boolean;
};

function parseDirectId(value: FormDataEntryValue | null | undefined, fieldLabel: string) {
  const raw = asOptionalString(value ?? null);
  if (!raw) {
    return null;
  }

  if (/^\d+$/.test(raw)) {
    return asPositiveInt(raw, fieldLabel);
  }

  return null;
}

function idFromRow(row: Record<string, unknown> | null | undefined, idColumn: string) {
  const parsed = Number(row?.[idColumn]);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

async function existsById<TTable extends LookupTable>(
  supabase: SupabaseClient,
  table: TTable,
  idColumn: LookupIdColumnByTable[TTable],
  id: number,
  fieldLabel: string,
) {
  const { data, error } = await supabase
    .from(table)
    .select(idColumn)
    .eq(idColumn as never, id as never)
    .maybeSingle();

  if (error) {
    throw new Error(`Não foi possível validar ${fieldLabel}.`);
  }

  return Boolean(data);
}

async function resolveByLabel<TTable extends LookupTable>(
  supabase: SupabaseClient,
  options: ResolveLookupIdOptions<TTable>,
  lookup: string,
) {
  const { table, idColumn, labelColumn, fieldLabel } = options;

  if (!labelColumn) {
    return null;
  }

  const { data: exactData, error: exactError } = await supabase
    .from(table)
    .select(idColumn)
    .ilike(labelColumn, lookup)
    .limit(2);

  if (exactError) {
    throw new Error(exactError.message);
  }

  if ((exactData?.length ?? 0) === 1) {
    const id = idFromRow(exactData?.[0] as Record<string, unknown>, idColumn);
    if (id) {
      return id;
    }
  }

  const { data: partialData, error: partialError } = await supabase
    .from(table)
    .select(idColumn)
    .ilike(labelColumn, `%${lookup}%`)
    .limit(2);

  if (partialError) {
    throw new Error(partialError.message);
  }

  if ((partialData?.length ?? 0) === 1) {
    const id = idFromRow(partialData?.[0] as Record<string, unknown>, idColumn);
    if (id) {
      return id;
    }
  }

  if ((exactData?.length ?? 0) > 1 || (partialData?.length ?? 0) > 1) {
    throw new Error(
      `Mais de um ${fieldLabel} encontrado. Selecione uma opção sugerida.`,
    );
  }

  return null;
}

export async function resolveLookupId<TTable extends LookupTable>(
  options: ResolveLookupIdOptions<TTable>,
) {
  const { supabase, directValue, lookupValue, table, idColumn, fieldLabel } = options;
  const required = options.required ?? true;

  const directId = parseDirectId(directValue, fieldLabel);
  if (directId) {
    return directId;
  }

  const lookup = asOptionalString(lookupValue ?? null);
  if (!lookup) {
    if (!required) {
      return null;
    }
    throw new Error(`Informe ${fieldLabel}.`);
  }

  const tokenId = parseIdTokenFromLookup(lookup);
  if (tokenId) {
    const found = await existsById(supabase, table, idColumn, tokenId, fieldLabel);
    if (found) {
      return tokenId;
    }
  }

  const resolvedByLabel = await resolveByLabel(supabase, options, lookup);
  if (resolvedByLabel) {
    return resolvedByLabel;
  }

  if (!required) {
    throw new Error(
      `${fieldLabel[0]?.toUpperCase() ?? ""}${fieldLabel.slice(1)} não encontrado(a). Selecione uma opção sugerida.`,
    );
  }

  throw new Error(`${fieldLabel[0]?.toUpperCase() ?? ""}${fieldLabel.slice(1)} não encontrado(a). Selecione uma opção sugerida.`);
}
