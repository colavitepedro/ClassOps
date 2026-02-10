import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildTecnicoLabelMap } from "@/lib/tecnico-label";

import { createLaboratorio, deleteLaboratorio } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  q?: string;
}>;

interface LaboratoriosPageProps {
  searchParams: SearchParams;
}

export default async function LaboratoriosPage({
  searchParams,
}: LaboratoriosPageProps) {
  const session = await requireTecnico();
  const isAdmin = session.tecnico.is_admin;
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const query = String(params.q ?? "").trim().toLowerCase();
  const [{ data: laboratorios }, tecnicosResult] = await Promise.all([
    supabase
      .from("laboratorio")
      .select(
        "id_lab, nome_lab, local_lab, ramal_lab, id_tec_responsavel, tecnico:id_tec_responsavel(nome_tec)",
      )
      .order("nome_lab"),
    isAdmin
      ? supabase.from("tecnico").select("id_tec, nome_tec").eq("ativo", true).order("nome_tec")
      : Promise.resolve({ data: [] as Array<{ id_tec: number; nome_tec: string }> }),
  ]);
  const tecnicos = tecnicosResult.data ?? [];
  const tecnicoLabelMap = buildTecnicoLabelMap(tecnicos);

  const filteredLabs = (laboratorios ?? []).filter((lab) => {
    if (!query) {
      return true;
    }

    const haystack = `${lab.nome_lab ?? ""} ${lab.local_lab ?? ""} ${lab.ramal_lab ?? ""} ${lab.tecnico?.nome_tec ?? ""}`.toLowerCase();
    return haystack.includes(query);
  });

  function tecnicoDisplayName(idTec: number | null, nomeTec: string | null | undefined) {
    if (!idTec) return nomeTec ?? "-";
    return tecnicoLabelMap.get(idTec) ?? nomeTec ?? "-";
  }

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
            {isAdmin ? (
              <select
                name="id_tec_responsavel"
                className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
                defaultValue=""
              >
                <option value="">Sem técnico responsável</option>
                {tecnicos.map((tecnico) => (
                  <option key={tecnico.id_tec} value={tecnico.id_tec}>
                    {tecnicoLabelMap.get(tecnico.id_tec) ?? tecnico.nome_tec}
                  </option>
                ))}
              </select>
            ) : (
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Responsável
                </p>
                <p className="mt-2 font-semibold text-[color:var(--color-fg)]">{session.tecnico.nome_tec}</p>
                <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                  Este laboratório ficará vinculado ao seu usuário.
                </p>
              </div>
            )}
            <Button type="submit" className="w-full">
              <Icons.plus aria-hidden="true" className="h-5 w-5" />
              Cadastrar laboratório
            </Button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Laboratórios cadastrados
            </h2>
            <span className="text-sm text-[color:var(--color-muted)]">
              {filteredLabs.length} registros
            </span>
          </div>

          <form method="GET" className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Filtrar por nome, local ou técnico..."
              className="sm:min-w-[320px]"
            />
            <Button type="submit" className="w-full sm:w-auto">
              <Icons.filter aria-hidden="true" className="h-5 w-5" />
              Filtrar
            </Button>
            <Link
              href="/dashboard/laboratorios"
              className="text-sm text-[color:var(--color-muted)] hover:underline"
            >
              Limpar
            </Link>
          </form>

          {filteredLabs.length > 0 ? (
            <>
              <div className="mt-4 space-y-3 md:hidden">
                {filteredLabs.map((laboratorio) => (
                  <article
                    key={laboratorio.id_lab}
                    className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
                  >
                    <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                      {laboratorio.nome_lab}
                    </p>
                    <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                      Local: {laboratorio.local_lab ?? laboratorio.ramal_lab ?? "-"}
                    </p>
                    <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                      Técnico: {tecnicoDisplayName(laboratorio.id_tec_responsavel ?? null, laboratorio.tecnico?.nome_tec)}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        href={`/dashboard/laboratorios/${laboratorio.id_lab}`}
                        className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]"
                      >
                        <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                        Editar
                      </Link>
                      <ConfirmActionForm
                        action={deleteLaboratorio}
                        confirmTitle="Excluir laboratório?"
                        confirmDescription="Confirme para remover o laboratório. A exclusão pode falhar se houver aulas/estoque vinculados."
                        confirmLabel="Excluir"
                        cancelLabel="Cancelar"
                        tone="danger"
                      >
                        <input type="hidden" name="id_lab" value={laboratorio.id_lab} />
                        <button className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-danger)]/40 bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-danger)]">
                          <Icons.trash aria-hidden="true" className="h-4 w-4" />
                          Excluir
                        </button>
                      </ConfirmActionForm>
                    </div>
                  </article>
                ))}
              </div>

              <div className="mt-4 hidden overflow-x-auto md:block">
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
                    {filteredLabs.map((laboratorio) => (
                      <tr
                        key={laboratorio.id_lab}
                        className="border-b border-[color:var(--color-border)] last:border-b-0"
                      >
                        <td className="px-2 py-3 font-medium">{laboratorio.nome_lab}</td>
                        <td className="px-2 py-3">
                          {laboratorio.local_lab ?? laboratorio.ramal_lab ?? "-"}
                        </td>
                        <td className="px-2 py-3">
                          {tecnicoDisplayName(laboratorio.id_tec_responsavel ?? null, laboratorio.tecnico?.nome_tec)}
                        </td>
                        <td className="px-2 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/dashboard/laboratorios/${laboratorio.id_lab}`}
                              className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                            >
                              <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                              Editar
                            </Link>
                            <ConfirmActionForm
                              action={deleteLaboratorio}
                              confirmTitle="Excluir laboratório?"
                              confirmDescription="Confirme para remover o laboratório. A exclusão pode falhar se houver aulas/estoque vinculados."
                              confirmLabel="Excluir"
                              cancelLabel="Cancelar"
                              tone="danger"
                            >
                              <input type="hidden" name="id_lab" value={laboratorio.id_lab} />
                              <button className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-danger)]/40 px-3 py-1 text-xs font-medium text-[color:var(--color-danger)]">
                                <Icons.trash aria-hidden="true" className="h-4 w-4" />
                                Excluir
                              </button>
                            </ConfirmActionForm>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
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

