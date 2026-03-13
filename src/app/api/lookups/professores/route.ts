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
    .from("professor")
    .select("id_prof, nome, email")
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
    id: row.id_prof,
    label: row.nome,
    meta: row.email ? `${row.email} | #${row.id_prof}` : `#${row.id_prof}`,
  }));

  return lookupJson(items);
}
