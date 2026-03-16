import { NextRequest, NextResponse } from "next/server";

import { getCurrentTecnico } from "@/lib/auth";
import {
  formatAulaLookupValue,
  parseLookupLimit,
  type LookupSuggestion,
} from "@/lib/lookups";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { runSupabaseRpc } from "@/lib/supabase/rpc";

export const dynamic = "force-dynamic";

type LookupAulaRow = {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  fim_aula: string;
  id_turma: number;
  codigo_turma: string | null;
  ano: number | null;
  semestre_letivo: number | null;
  turno: string | null;
  disciplina_nome: string | null;
  professor_nome: string | null;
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
  const { data, error } = await runSupabaseRpc<LookupAulaRow>(
    supabase,
    "lookup_aulas",
    {
      p_query: request.nextUrl.searchParams.get("q"),
      p_limit: parseLookupLimit(request.nextUrl.searchParams.get("limit")),
      p_lab_id: parseLabId(request.nextUrl.searchParams.get("lab_id")),
    },
  );

  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  const items: LookupSuggestion[] = data.map((row) => ({
    id: row.id_aula,
    label:
      formatAulaLookupValue({
        id_aula: row.id_aula,
        data_aula: row.data_aula,
        inicio_aula: row.inicio_aula,
        turma: {
          id_turma: row.id_turma,
          codigo_turma: row.codigo_turma,
          ano: row.ano,
          semestre_letivo: row.semestre_letivo,
          turno: row.turno,
          disciplina: { nome: row.disciplina_nome },
          turma_professor: row.professor_nome
            ? [{ professor: { nome: row.professor_nome } }]
            : null,
        },
      }) ?? `Aula | #${row.id_aula}`,
  }));

  return NextResponse.json({ items });
}
