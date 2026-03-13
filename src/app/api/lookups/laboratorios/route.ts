import { NextRequest, NextResponse } from "next/server";

import { getCurrentTecnico } from "@/lib/auth";
import {
  formatLaboratorioLookupValue,
  parseLookupLimit,
  type LookupSuggestion,
} from "@/lib/lookups";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { runSupabaseRpc } from "@/lib/supabase/rpc";

export const dynamic = "force-dynamic";

type LookupLaboratorioRow = {
  id_lab: number;
  nome_lab: string | null;
  local_lab: string | null;
};

export async function GET(request: NextRequest) {
  const session = await getCurrentTecnico();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await runSupabaseRpc<LookupLaboratorioRow>(
    supabase,
    "lookup_laboratorios",
    {
      p_query: request.nextUrl.searchParams.get("q"),
      p_limit: parseLookupLimit(request.nextUrl.searchParams.get("limit")),
    },
  );

  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  const items: LookupSuggestion[] = data.map((row) => ({
    id: row.id_lab,
    label:
      formatLaboratorioLookupValue({
        id_lab: row.id_lab,
        nome_lab: row.nome_lab,
        local_lab: row.local_lab,
      }) ?? `Laboratório | #${row.id_lab}`,
  }));

  return NextResponse.json({ items });
}
