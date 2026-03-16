import { redirect } from "next/navigation";

import { StockAddView } from "@/components/estoque/StockAddView";
import { requireTecnico } from "@/lib/auth";
import { buildStockHref, parseStockLabValue } from "@/lib/estoque";
import { getLaboratorioLookupLabelById } from "@/lib/lookups";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  lab?: string;
}>;

interface PageProps {
  searchParams: SearchParams;
}

export default async function AddEquipamentoPage({ searchParams }: PageProps) {
  await requireTecnico();
  const params = await searchParams;
  const lab = parseStockLabValue(params.lab);

  if (typeof lab !== "number") {
    redirect(
      buildStockHref({
        tab: "overview",
        lab,
        params: {
          error: "Selecione um laboratório específico antes de cadastrar itens.",
        },
      }),
    );
  }

  const labLabel = await getLaboratorioLookupLabelById(lab);

  return (
    <StockAddView
      itemType="A"
      labId={lab}
      labLabel={labLabel}
      feedback={params}
      backHref={buildStockHref({ tab: "overview", lab })}
      returnTo={buildStockHref({ tab: "balances", lab })}
    />
  );
}
