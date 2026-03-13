import { NextRequest, NextResponse } from "next/server";

import {
  formatTurmaLookupLabel,
  type LookupSuggestion,
} from "@/lib/lookups";
import {
  getLookupRouteContext,
  lookupJson,
  parseLookupLimit,
} from "@/lib/lookups-api";
import { runSupabaseRpc } from "@/lib/supabase/rpc";

export const dynamic = "force-dynamic";

type LookupTurmaRow = {
  id_turma: number;
  codigo_turma: string | null;
  ano: number | null;
  semestre_letivo: number | null;
  turno: string | null;
  disciplina_nome: string | null;
  professor_nome: string | null;
};

export async function GET(request: NextRequest) {
  const { response, supabase } = await getLookupRouteContext();
  if (response || !supabase) {
    return response as NextResponse;
  }

  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get("q");
  const limit = parseLookupLimit(searchParams.get("limit"));
  const { data, error } = await runSupabaseRpc<LookupTurmaRow>(
    supabase,
    "lookup_turmas",
    {
      p_query: query,
      p_limit: limit,
    },
  );

  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  const items: LookupSuggestion[] = data.map((row) => ({
    id: row.id_turma,
    label:
      formatTurmaLookupLabel({
        id_turma: row.id_turma,
        codigo_turma: row.codigo_turma,
        ano: row.ano,
        semestre_letivo: row.semestre_letivo,
        turno: row.turno,
        disciplina: { nome: row.disciplina_nome },
        turma_professor: row.professor_nome
          ? [{ professor: { nome: row.professor_nome } }]
          : null,
      }) ?? `Turma #${row.id_turma}`,
    meta: `#${row.id_turma}`,
  }));

  return lookupJson(items);
}
