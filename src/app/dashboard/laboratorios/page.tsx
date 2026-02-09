import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { createLaboratorio, deleteLaboratorio } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface LaboratoriosPageProps {
  searchParams: SearchParams;
}

export default async function LaboratoriosPage({
  searchParams,
}: LaboratoriosPageProps) {
  await requireTecnico();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const [{ data: laboratorios }, { data: tecnicos }] = await Promise.all([
    supabase
      .from("laboratorio")
      .select(
        "id_lab, nome_lab, local_lab, ramal_lab, id_tec_responsavel, tecnico:id_tec_responsavel(nome_tec)",
      )
      .order("nome_lab"),
    supabase.from("tecnico").select("id_tec, nome_tec").eq("ativo", true).order("nome_tec"),
  ]);

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Laboratórios"
        description="Configure laboratórios e seus técnicos responsáveis para o planejamento de aulas."
      />
      <FeedbackBanner error={params.error} message={params.message} />

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Novo laboratório
          </h2>
          <form action={createLaboratorio} className="mt-4 space-y-3">
            <Input name="nome_lab" placeholder="Nome do laboratório" required />
            <Input name="local_lab" placeholder="Local (opcional)" />
            <Input name="ramal_lab" placeholder="Ramal (opcional)" />
            <select
              name="id_tec_responsavel"
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              defaultValue=""
            >
              <option value="">Sem técnico responsável</option>
              {tecnicos?.map((tecnico) => (
                <option key={tecnico.id_tec} value={tecnico.id_tec}>
                  {tecnico.nome_tec}
                </option>
              ))}
            </select>
            <button className="h-11 w-full rounded-[var(--radius-lg)] bg-[color:var(--color-accent)] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(31,76,216,0.22)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(31,76,216,0.26)] active:translate-y-0">
              Cadastrar laboratório
            </button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Laboratórios cadastrados
            </h2>
            <span className="text-sm text-[color:var(--color-muted)]">
              {laboratorios?.length ?? 0} registros
            </span>
          </div>

          {laboratorios && laboratorios.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                    <th className="px-2 py-2 font-medium">Laboratório</th>
                    <th className="px-2 py-2 font-medium">Local</th>
                    <th className="px-2 py-2 font-medium">Técnico</th>
                    <th className="px-2 py-2 font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {laboratorios.map((laboratorio) => (
                    <tr
                      key={laboratorio.id_lab}
                      className="border-b border-[color:var(--color-border)] last:border-b-0"
                    >
                      <td className="px-2 py-3 font-medium">{laboratorio.nome_lab}</td>
                      <td className="px-2 py-3">
                        {laboratorio.local_lab ?? laboratorio.ramal_lab ?? "-"}
                      </td>
                      <td className="px-2 py-3">
                        {laboratorio.tecnico?.nome_tec ?? "-"}
                      </td>
                      <td className="px-2 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/dashboard/laboratorios/${laboratorio.id_lab}`}
                            className="rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                          >
                            Editar
                          </Link>
                          <form action={deleteLaboratorio}>
                            <input
                              type="hidden"
                              name="id_lab"
                              value={laboratorio.id_lab}
                            />
                            <button className="rounded-full border border-[color:var(--color-danger)]/40 px-3 py-1 text-xs font-medium text-[color:var(--color-danger)]">
                              Excluir
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-sm text-[color:var(--color-muted)]">
              Nenhum laboratório cadastrado.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}

