import { NextRequest, NextResponse } from "next/server";

import {
  formatAulaLookupLabel,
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

type LookupAulaRow = {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  fim_aula: string;
  id_turma: number | null;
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
  const { data, error } = await runSupabaseRpc<LookupAulaRow>(
    supabase,
    "lookup_aulas",
    {
      p_query: searchParams.get("q"),
      p_limit: parseLookupLimit(searchParams.get("limit")),
      p_lab_id: parseOptionalLookupId(searchParams.get("lab_id")),
    },
  );

  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  const items: LookupSuggestion[] = data.map((row) => ({
    id: row.id_aula,
    label:
      formatAulaLookupLabel({
        id_aula: row.id_aula,
        data_aula: row.data_aula,
        inicio_aula: row.inicio_aula,
        fim_aula: row.fim_aula,
        turma: row.id_turma
          ? {
              id_turma: row.id_turma,
              codigo_turma: row.codigo_turma,
              ano: row.ano,
              semestre_letivo: row.semestre_letivo,
              turno: row.turno,
              disciplina: { nome: row.disciplina_nome },
              turma_professor: row.professor_nome
                ? [{ professor: { nome: row.professor_nome } }]
                : null,
            }
          : null,
      }) ?? `Aula #${row.id_aula}`,
    meta: `#${row.id_aula}`,
  }));

  return lookupJson(items);
}
