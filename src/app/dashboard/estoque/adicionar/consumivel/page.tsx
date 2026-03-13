import { StockAddView } from "@/components/estoque/StockAddView";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface PageProps {
  searchParams: SearchParams;
}

export default async function AddConsumivelPage({ searchParams }: PageProps) {
  const params = await searchParams;

  return <StockAddView itemType="C" feedback={params} />;
}
