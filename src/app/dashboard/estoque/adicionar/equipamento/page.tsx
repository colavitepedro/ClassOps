import { StockAddView } from "@/components/estoque/StockAddView";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface PageProps {
  searchParams: SearchParams;
}

export default async function AddEquipamentoPage({ searchParams }: PageProps) {
  const params = await searchParams;

  return <StockAddView itemType="A" feedback={params} />;
}
