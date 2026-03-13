import { NextRequest, NextResponse } from "next/server";

import {
  formatItemLookupLabel,
  type LookupSuggestion,
} from "@/lib/lookups";
import {
  getLookupRouteContext,
  lookupJson,
  parseLookupLimit,
  parseOptionalLookupId,
} from "@/lib/lookups-api";
import { runSupabaseRpc } from "@/lib/supabase/rpc";

export const dynamic = "force-dynamic";

type LookupItemRow = {
  id_item: number;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: "A" | "B" | "C";
  tem_no_laboratorio: boolean;
};

async function resolveItems(
  request: NextRequest,
  labId: number | null,
  onlyMovable: boolean,
) {
  const { response, supabase } = await getLookupRouteContext();
  if (response || !supabase) {
    return {
      response: response as NextResponse,
      items: [] as LookupSuggestion[],
    };
  }

  const searchParams = request.nextUrl.searchParams;
  const limit = parseLookupLimit(searchParams.get("limit"));
  const query = searchParams.get("q");
  const { data, error } = await runSupabaseRpc<LookupItemRow>(
    supabase,
    "lookup_itens",
    {
      p_query: query,
      p_limit: limit,
      p_lab_id: labId,
      p_only_movable: onlyMovable,
    },
  );

  if (error) {
    return {
      response: NextResponse.json({ error }, { status: 500 }),
      items: [] as LookupSuggestion[],
    };
  }

  return {
    response: null,
    items: data.map((row) => ({
      id: row.id_item,
      label:
        formatItemLookupLabel({
          id_item: row.id_item,
          nome_item: row.nome_item,
          unidade_medida: row.unidade_medida,
          tipo_controle: row.tipo_controle,
        }) ?? row.nome_item,
      meta: row.tem_no_laboratorio ? `#${row.id_item}` : `Catalogo geral | #${row.id_item}`,
    })),
  };
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const labId = parseOptionalLookupId(searchParams.get("lab_id"));
  const onlyMovable = searchParams.get("only_movable") === "1";

  const primary = await resolveItems(request, labId, onlyMovable);
  if (primary.response) {
    return primary.response;
  }

  if (primary.items.length > 0 || !labId) {
    return lookupJson(primary.items);
  }

  const fallback = await resolveItems(request, null, onlyMovable);
  if (fallback.response) {
    return fallback.response;
  }

  return lookupJson(fallback.items);
}
