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

import { createProfessor, deleteProfessor } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  q?: string;
}>;

interface ProfessoresPageProps {
  searchParams: SearchParams;
}

export default async function ProfessoresPage({
  searchParams,
}: ProfessoresPageProps) {
  await requireTecnico();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const query = String(params.q ?? "").trim().toLowerCase();
  const { data: professores } = await supabase
    .from("professor")
    .select("id_prof, nome, email, professor_telefone(telefone)")
    .order("nome");

  const filteredProfessores = (professores ?? []).filter((professor) => {
    if (!query) {
      return true;
    }

    const phones = professor.professor_telefone?.map((item) => item.telefone).join(" ") ?? "";
    const haystack = `${professor.nome ?? ""} ${professor.email ?? ""} ${phones}`.toLowerCase();
    return haystack.includes(query);
  });

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Professores"
        description="Mantenha o cadastro de professores com e-mail opcional e um ou mais telefones."
      />
      <FeedbackBanner error={params.error} message={params.message} />

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Novo professor</h2>
          <form action={createProfessor} className="mt-4 space-y-3">
            <Input name="nome" placeholder="Nome do professor" required />
            <Input name="email" type="email" placeholder="email@instituicao.com (opcional)" />
            <textarea
              name="telefones"
              className="min-h-24 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              placeholder={"Telefones (opcional)\nUm por linha ou separados por vírgula"}
            />
            <Button type="submit" className="w-full">
              <Icons.plus aria-hidden="true" className="h-5 w-5" />
              Cadastrar professor
            </Button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Professores cadastrados
            </h2>
            <span className="text-sm text-[color:var(--color-muted)]">
              {filteredProfessores.length} registros
            </span>
          </div>

          <form method="GET" className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Filtrar por nome, e-mail ou telefone..."
              className="sm:min-w-[320px]"
            />
            <Button type="submit" className="w-full sm:w-auto">
              <Icons.filter aria-hidden="true" className="h-5 w-5" />
              Filtrar
            </Button>
            <Link
              href="/dashboard/professores"
              className="text-sm text-[color:var(--color-muted)] hover:underline"
            >
              Limpar
            </Link>
          </form>

          {filteredProfessores.length > 0 ? (
            <>
              <div className="mt-4 space-y-3 md:hidden">
                {filteredProfessores.map((professor) => {
                  const phones = professor.professor_telefone?.map((item) => item.telefone) ?? [];

                  return (
                    <article
                      key={professor.id_prof}
                      className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
                    >
                      <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                        {professor.nome}
                      </p>
                      <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                        E-mail: {professor.email ?? "-"}
                      </p>
                      <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                        Telefones: {phones.length > 0 ? phones.join(", ") : "-"}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-2">
                        <Link
                          href={`/dashboard/professores/${professor.id_prof}`}
                          className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-fg)]"
                        >
                          <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                          Editar
                        </Link>
                        <ConfirmActionForm
                          action={deleteProfessor}
                          confirmTitle="Excluir professor?"
                          confirmDescription="Confirme para excluir o professor. Vínculos com turmas serão removidos."
                          confirmLabel="Excluir"
                          cancelLabel="Cancelar"
                          tone="danger"
                        >
                          <input type="hidden" name="id_prof" value={professor.id_prof} />
                          <button className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-danger)]/40 bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--color-danger)]">
                            <Icons.trash aria-hidden="true" className="h-4 w-4" />
                            Excluir
                          </button>
                        </ConfirmActionForm>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="mt-4 hidden overflow-x-auto md:block">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                      <th className="px-2 py-2 font-medium">Nome</th>
                      <th className="px-2 py-2 font-medium">E-mail</th>
                      <th className="px-2 py-2 font-medium">Telefones</th>
                      <th className="px-2 py-2 font-medium">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProfessores.map((professor) => {
                      const phones = professor.professor_telefone?.map((item) => item.telefone) ?? [];

                      return (
                        <tr
                          key={professor.id_prof}
                          className="border-b border-[color:var(--color-border)] last:border-b-0"
                        >
                          <td className="px-2 py-3 font-medium">{professor.nome}</td>
                          <td className="px-2 py-3">{professor.email ?? "-"}</td>
                          <td className="px-2 py-3">
                            {phones.length > 0 ? phones.join(", ") : "-"}
                          </td>
                          <td className="px-2 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/dashboard/professores/${professor.id_prof}`}
                                className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                              >
                                <Icons.pencil aria-hidden="true" className="h-4 w-4" />
                                Editar
                              </Link>
                              <ConfirmActionForm
                                action={deleteProfessor}
                                confirmTitle="Excluir professor?"
                                confirmDescription="Confirme para excluir o professor. Vínculos com turmas serão removidos."
                                confirmLabel="Excluir"
                                cancelLabel="Cancelar"
                                tone="danger"
                              >
                                <input type="hidden" name="id_prof" value={professor.id_prof} />
                                <button className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-danger)]/40 px-3 py-1 text-xs font-medium text-[color:var(--color-danger)]">
                                  <Icons.trash aria-hidden="true" className="h-4 w-4" />
                                  Excluir
                                </button>
                              </ConfirmActionForm>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <p className="mt-4 text-sm text-[color:var(--color-muted)]">
              Nenhum professor cadastrado.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
