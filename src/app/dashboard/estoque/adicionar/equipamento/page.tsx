import { StockAddView } from "@/components/estoque/StockAddView";
import { requireTecnico } from "@/lib/auth";
import { buildStockHref, parseStockLabValue } from "@/lib/estoque";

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

  return (
    <StockAddView
      itemType="A"
      feedback={params}
      backHref={buildStockHref({ tab: "overview", lab })}
      returnTo={buildStockHref({ tab: "balances", lab })}
    />
  );
}
