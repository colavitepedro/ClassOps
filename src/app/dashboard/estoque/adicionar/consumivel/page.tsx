import { StockAddView } from "@/components/estoque/StockAddView";
import { requireTecnico } from "@/lib/auth";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface PageProps {
  searchParams: SearchParams;
}

export default async function AddConsumivelPage({ searchParams }: PageProps) {
  await requireTecnico();
  const params = await searchParams;

  return <StockAddView itemType="C" feedback={params} />;
}

