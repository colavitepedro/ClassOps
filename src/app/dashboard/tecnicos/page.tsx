import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { Card } from "@/components/ui/card";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface TecnicosPageProps {
  searchParams: SearchParams;
}

export default async function TecnicosPage({ searchParams }: TecnicosPageProps) {
  await requireTecnico();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: tecnicos } = await supabase
    .from("tecnico")
    .select(
      "id_tec, nome_tec, ativo, auth_user_id, tecnico_email(email), tecnico_telefone(telefone)",
    )
    .order("nome_tec");

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Técnicos"
        description="Visualize e gerencie os técnicos que acessam o sistema."
      />
      <FeedbackBanner error={params.error} message={params.message} />

      <Card className="p-5 sm:p-6">
        {tecnicos && tecnicos.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                  <th className="px-2 py-2 font-medium">Nome</th>
                  <th className="px-2 py-2 font-medium">E-mail</th>
                  <th className="px-2 py-2 font-medium">Telefone</th>
                  <th className="px-2 py-2 font-medium">Status</th>
                  <th className="px-2 py-2 font-medium">Ações</th>
                </tr>
              </thead>
              <tbody>
                {tecnicos.map((tecnico) => (
                  <tr
                    key={tecnico.id_tec}
                    className="border-b border-[color:var(--color-border)] last:border-b-0"
                  >
                    <td className="px-2 py-3 font-medium">{tecnico.nome_tec}</td>
                    <td className="px-2 py-3">{tecnico.tecnico_email?.[0]?.email ?? "-"}</td>
                    <td className="px-2 py-3">
                      {tecnico.tecnico_telefone?.[0]?.telefone ?? "-"}
                    </td>
                    <td className="px-2 py-3">
                      <span
                        className={`rounded-full px-2 py-1 text-xs ${
                          tecnico.ativo
                            ? "bg-[color:var(--color-success)]/15 text-[color:var(--color-success)]"
                            : "bg-[color:var(--color-danger)]/15 text-[color:var(--color-danger)]"
                        }`}
                      >
                        {tecnico.ativo ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td className="px-2 py-3">
                      <Link
                        href={`/dashboard/tecnicos/${tecnico.id_tec}`}
                        className="rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                      >
                        Editar
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-[color:var(--color-muted)]">
            Nenhum técnico encontrado.
          </p>
        )}
      </Card>
    </div>
  );
}
