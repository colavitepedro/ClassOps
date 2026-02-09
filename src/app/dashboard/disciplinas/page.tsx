import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { createDisciplina, deleteDisciplina } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface DisciplinasPageProps {
  searchParams: SearchParams;
}

export default async function DisciplinasPage({
  searchParams,
}: DisciplinasPageProps) {
  await requireTecnico();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: disciplinas } = await supabase
    .from("disciplina")
    .select("id_disciplina, nome, observacoes")
    .order("nome");

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Disciplinas"
        description="Gerencie disciplinas usadas nas turmas e no planejamento das aulas."
      />
      <FeedbackBanner error={params.error} message={params.message} />

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Nova disciplina</h2>
          <form action={createDisciplina} className="mt-4 space-y-3">
            <Input name="nome" placeholder="Nome da disciplina" required />
            <textarea
              name="observacoes"
              className="min-h-24 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
              placeholder="Observações (opcional)"
            />
            <button className="h-11 w-full rounded-[var(--radius-lg)] bg-[color:var(--color-accent)] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(15,15,15,0.24)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(15,15,15,0.32)] active:translate-y-0">
              Cadastrar disciplina
            </button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Disciplinas cadastradas
            </h2>
            <span className="text-sm text-[color:var(--color-muted)]">
              {disciplinas?.length ?? 0} registros
            </span>
          </div>

          {disciplinas && disciplinas.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                    <th className="px-2 py-2 font-medium">Disciplina</th>
                    <th className="px-2 py-2 font-medium">Observações</th>
                    <th className="px-2 py-2 font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {disciplinas.map((disciplina) => (
                    <tr
                      key={disciplina.id_disciplina}
                      className="border-b border-[color:var(--color-border)] last:border-b-0"
                    >
                      <td className="px-2 py-3 font-medium">{disciplina.nome}</td>
                      <td className="max-w-xs truncate px-2 py-3">
                        {disciplina.observacoes ?? "-"}
                      </td>
                      <td className="px-2 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/dashboard/disciplinas/${disciplina.id_disciplina}`}
                            className="rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                          >
                            Editar
                          </Link>
                          <form action={deleteDisciplina}>
                            <input
                              type="hidden"
                              name="id_disciplina"
                              value={disciplina.id_disciplina}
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
              Nenhuma disciplina cadastrada.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
