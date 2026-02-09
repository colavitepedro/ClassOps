import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { createCurso, deleteCurso } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface CursosPageProps {
  searchParams: SearchParams;
}

export default async function CursosPage({ searchParams }: CursosPageProps) {
  await requireTecnico();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: cursos } = await supabase
    .from("curso")
    .select("id_curso, nome, cor_hex")
    .order("nome");

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Cursos"
        description="Cadastre e mantenha os cursos utilizados nas turmas e na matriz curricular."
      />
      <FeedbackBanner error={params.error} message={params.message} />

      <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Novo curso
          </h2>
          <form action={createCurso} className="mt-4 space-y-3">
            <Input name="nome" placeholder="Nome do curso" required />
            <Input name="cor_hex" placeholder="Cor (opcional) ex: #111827" />
            <button className="h-11 w-full rounded-[var(--radius-lg)] bg-[color:var(--color-accent)] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(31,76,216,0.22)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(31,76,216,0.26)] active:translate-y-0">
              Cadastrar curso
            </button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Cursos cadastrados
            </h2>
            <span className="text-sm text-[color:var(--color-muted)]">
              {cursos?.length ?? 0} registros
            </span>
          </div>

          {cursos && cursos.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                    <th className="px-2 py-2 font-medium">Curso</th>
                    <th className="px-2 py-2 font-medium">Cor</th>
                    <th className="px-2 py-2 font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {cursos.map((curso) => (
                    <tr
                      key={curso.id_curso}
                      className="border-b border-[color:var(--color-border)] last:border-b-0"
                    >
                      <td className="px-2 py-3 font-medium">{curso.nome}</td>
                      <td className="px-2 py-3">{curso.cor_hex ?? "-"}</td>
                      <td className="px-2 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/dashboard/cursos/${curso.id_curso}`}
                            className="rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs font-medium"
                          >
                            Editar
                          </Link>
                          <form action={deleteCurso}>
                            <input
                              type="hidden"
                              name="id_curso"
                              value={curso.id_curso}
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
              Nenhum curso cadastrado.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}

