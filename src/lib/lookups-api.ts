import { NextResponse } from "next/server";

import { getCurrentTecnico } from "@/lib/auth";
import type { LookupSuggestion } from "@/lib/lookups";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export function parseLookupLimit(
  value: string | null | undefined,
  fallback = 20,
  max = 20,
) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    return fallback;
  }

  return Math.min(parsed, max);
}

export function parseOptionalLookupId(value: string | null | undefined) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

export async function getLookupRouteContext() {
  const session = await getCurrentTecnico();

  if (!session) {
    return {
      response: NextResponse.json({ error: "Nao autenticado." }, { status: 401 }),
      supabase: null,
    };
  }

  return {
    response: null,
    supabase: await createSupabaseServerClient(),
  };
}

export function lookupJson(items: LookupSuggestion[]) {
  return NextResponse.json({ items });
}
