import { getStockLabLabel, parseStockLabValue } from "@/lib/estoque";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type AccessibleStockLab = {
  id_lab: number;
  nome_lab: string;
  local_lab: string | null;
};

export async function resolveAccessibleStockLab(rawLab: string | undefined) {
  const supabase = await createSupabaseServerClient();
  const requestedLab = parseStockLabValue(rawLab);
  const { data } = await supabase
    .from("laboratorio")
    .select("id_lab, nome_lab, local_lab")
    .order("nome_lab");

  const labs = ((data ?? []) as AccessibleStockLab[]).filter(
    (lab) => Number.isInteger(lab.id_lab) && lab.id_lab > 0,
  );
  const resolvedLab =
    typeof requestedLab === "number"
      ? labs.find((lab) => lab.id_lab === requestedLab) ?? null
      : null;
  const fallbackLab = resolvedLab ?? labs[0] ?? null;

  return {
    requestedLab,
    lab: fallbackLab,
    labId: fallbackLab?.id_lab ?? null,
    labLabel: fallbackLab ? getStockLabLabel(fallbackLab) : null,
    shouldRedirect:
      fallbackLab !== null &&
      (typeof requestedLab !== "number" || requestedLab !== fallbackLab.id_lab),
  };
}
