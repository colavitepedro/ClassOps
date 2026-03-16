import { redirect } from "next/navigation";

import { buildStockHref, parseStockLabValue } from "@/lib/estoque";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  q?: string;
  tipo?: string;
  id_lab?: string;
  saldo?: string;
  ordem?: string;
  page?: string;
}>;

interface EstoqueConsultaPageProps {
  searchParams: SearchParams;
}

export default async function EstoqueConsultaPage({
  searchParams,
}: EstoqueConsultaPageProps) {
  const params = await searchParams;

  redirect(
    buildStockHref({
      tab: "balances",
      lab: parseStockLabValue(params.id_lab) ?? null,
      params: {
        bal_q: params.q,
        bal_tipo: params.tipo,
        bal_saldo: params.saldo,
        bal_ordem: params.ordem,
        bal_page: params.page,
        error: params.error,
        message: params.message,
      },
    }),
  );
}
