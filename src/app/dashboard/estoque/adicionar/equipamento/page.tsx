import { StockAddView } from "@/components/estoque/StockAddView";
import { requireTecnico } from "@/lib/auth";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface PageProps {
  searchParams: SearchParams;
}

export default async function AddEquipamentoPage({ searchParams }: PageProps) {
  await requireTecnico();
  const params = await searchParams;

  return <StockAddView itemType="A" feedback={params} />;
}

