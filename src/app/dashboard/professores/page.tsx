import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { createProfessor, deleteProfessor } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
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
  const { data: professores } = await supabase
    .from("professor")
    .select("id_prof, nome, email, professor_telefone(telefone)")
    .order("nome");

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
            <button className="h-11 w-full rounded-[var(--radius-lg)] bg-[color:var(--color-accent)] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(15,15,15,0.24)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(15,15,15,0.32)] active:translate-y-0">
              Cadastrar professor
            </button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Professores cadastrados
            </h2>
            <span className="text-sm text-[color:var(--color-muted)]">
              {professores?.length ?? 0} registros
            </span>
          </div>

          {professores && professores.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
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
                  {professores.map((professor) => {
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
                              className="rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                            >
                              Editar
                            </Link>
                            <form action={deleteProfessor}>
                              <input
                                type="hidden"
                                name="id_prof"
                                value={professor.id_prof}
                              />
                              <button className="rounded-full border border-[color:var(--color-danger)]/40 px-3 py-1 text-xs font-medium text-[color:var(--color-danger)]">
                                Excluir
                              </button>
                            </form>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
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
