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
    .from("tecnico")
    .select("id_tec, nome_tec")
    .eq("ativo", true)
    .order("nome_tec")
    .limit(limit);

  if (query) {
    lookup = lookup.ilike("nome_tec", `%${query}%`);
  }

  const { data, error } = await lookup;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const items: LookupSuggestion[] = (data ?? []).map((row) => ({
    id: row.id_tec,
    label: row.nome_tec,
    meta: `#${row.id_tec}`,
  }));

  return lookupJson(items);
}
