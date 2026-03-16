import { NextRequest, NextResponse } from "next/server";

import { getCurrentTecnico } from "@/lib/auth";
import {
  formatItemLookupValue,
  parseLookupLimit,
  type LookupSuggestion,
} from "@/lib/lookups";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { runSupabaseRpc } from "@/lib/supabase/rpc";

export const dynamic = "force-dynamic";

type LookupItemRow = {
  id_item: number;
  nome_item: string | null;
  unidade_medida: string | null;
  tipo_controle: "A" | "B" | "C";
  tem_no_laboratorio: boolean;
};

function parseLabId(value: string | null) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export async function GET(request: NextRequest) {
  const session = await getCurrentTecnico();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await runSupabaseRpc<LookupItemRow>(
    supabase,
    "lookup_itens",
    {
      p_query: request.nextUrl.searchParams.get("q"),
      p_limit: parseLookupLimit(request.nextUrl.searchParams.get("limit")),
      p_lab_id: parseLabId(request.nextUrl.searchParams.get("lab_id")),
      p_only_movable:
        request.nextUrl.searchParams.get("only_movable") === "1" ||
        request.nextUrl.searchParams.get("only_movable") === "true",
    },
  );

  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  const items: LookupSuggestion[] = data.map((row) => ({
    id: row.id_item,
    label:
      formatItemLookupValue({
        id_item: row.id_item,
        nome_item: row.nome_item,
        unidade_medida: row.unidade_medida,
        tipo_controle: row.tipo_controle,
      }) ?? `Item | #${row.id_item}`,
    meta: row.tem_no_laboratorio ? "Disponível neste laboratório" : null,
  }));

  return NextResponse.json({ items });
}
