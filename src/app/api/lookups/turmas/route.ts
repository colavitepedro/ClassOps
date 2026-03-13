import { NextRequest, NextResponse } from "next/server";

import { getCurrentTecnico } from "@/lib/auth";
import {
  formatTurmaLookupValue,
  parseLookupLimit,
  type LookupSuggestion,
} from "@/lib/lookups";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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
  const session = await getCurrentTecnico();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await runSupabaseRpc<LookupTurmaRow>(
    supabase,
    "lookup_turmas",
    {
      p_query: request.nextUrl.searchParams.get("q"),
      p_limit: parseLookupLimit(request.nextUrl.searchParams.get("limit")),
    },
  );

  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }

  const items: LookupSuggestion[] = data.map((row) => ({
    id: row.id_turma,
    label:
      formatTurmaLookupValue({
        id_turma: row.id_turma,
        codigo_turma: row.codigo_turma,
        ano: row.ano,
        semestre_letivo: row.semestre_letivo,
        turno: row.turno,
        disciplina: { nome: row.disciplina_nome },
        turma_professor: row.professor_nome
          ? [{ professor: { nome: row.professor_nome } }]
          : null,
      }) ?? `Turma | #${row.id_turma}`,
  }));

  return NextResponse.json({ items });
}
