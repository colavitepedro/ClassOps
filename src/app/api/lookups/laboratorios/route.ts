import { NextRequest, NextResponse } from "next/server";

import type { LookupSuggestion } from "@/lib/lookups";
import {
  getLookupRouteContext,
  lookupJson,
  parseLookupLimit,
} from "@/lib/lookups-api";
import { runSupabaseRpc } from "@/lib/supabase/rpc";

export const dynamic = "force-dynamic";

type LookupLaboratorioRow = {
  id_lab: number;
  nome_lab: string;
  local_lab: string | null;
};

export async function GET(request: NextRequest) {
  const { response, supabase } = await getLookupRouteContext();
  if (response || !supabase) {
    return response as NextResponse;
  }

  const searchParams = request.nextUrl.searchParams;
  const { data, error } = await runSupabaseRpc<LookupLaboratorioRow>(
    supabase,
    "lookup_laboratorios",
    {
      p_query: searchParams.get("q"),
      p_limit: parseLookupLimit(searchParams.get("limit")),
    },
  );

  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  const items: LookupSuggestion[] = data.map((row) => ({
    id: row.id_lab,
    label: row.nome_lab,
    meta: row.local_lab ? `${row.local_lab} | #${row.id_lab}` : `#${row.id_lab}`,
  }));

  return lookupJson(items);
}
