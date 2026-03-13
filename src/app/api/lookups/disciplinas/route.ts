import { NextRequest, NextResponse } from "next/server";

import type { LookupSuggestion } from "@/lib/lookups";
import {
  getLookupRouteContext,
  lookupJson,
  parseLookupLimit,
} from "@/lib/lookups-api";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { response, supabase } = await getLookupRouteContext();
  if (response || !supabase) {
    return response as NextResponse;
  }

  const searchParams = request.nextUrl.searchParams;
  const query = String(searchParams.get("q") ?? "").trim();
  const limit = parseLookupLimit(searchParams.get("limit"));
  let lookup = supabase
    .from("disciplina")
    .select("id_disciplina, nome")
    .order("nome")
    .limit(limit);

  if (query) {
    lookup = lookup.ilike("nome", `%${query}%`);
  }

  const { data, error } = await lookup;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const items: LookupSuggestion[] = (data ?? []).map((row) => ({
    id: row.id_disciplina,
    label: row.nome,
    meta: `#${row.id_disciplina}`,
  }));

  return lookupJson(items);
}
