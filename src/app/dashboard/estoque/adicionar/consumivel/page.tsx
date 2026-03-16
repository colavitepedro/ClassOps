import { redirect } from "next/navigation";

import { StockAddView } from "@/components/estoque/StockAddView";
import { requireTecnico } from "@/lib/auth";
import { buildStockHref } from "@/lib/estoque";

import { resolveAccessibleStockLab } from "../resolveAccessibleStockLab";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  lab?: string;
}>;

interface PageProps {
  searchParams: SearchParams;
}

export default async function AddConsumivelPage({ searchParams }: PageProps) {
  await requireTecnico();
  const params = await searchParams;
  const { labId, labLabel, shouldRedirect } = await resolveAccessibleStockLab(
    params.lab,
  );

  if (!labId) {
    redirect(
      buildStockHref({
        tab: "overview",
        params: {
          error: "Nenhum laboratório acessível para cadastro de itens.",
        },
      }),
    );
  }

  if (shouldRedirect) {
    redirect(`/dashboard/estoque/adicionar/consumivel?lab=${labId}`);
  }

  return (
    <StockAddView
      itemType="C"
      labId={labId}
      labLabel={labLabel}
      feedback={params}
      backHref={buildStockHref({ tab: "overview", lab: labId })}
      returnTo={buildStockHref({ tab: "balances", lab: labId })}
    />
  );
}
