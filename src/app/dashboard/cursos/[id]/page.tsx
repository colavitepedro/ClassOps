import Link from "next/link";
import { notFound } from "next/navigation";

import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { parseRouteId } from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { updateCurso } from "../actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface EditCursoPageProps {
  params: Params;
  searchParams: SearchParams;
}

export default async function EditCursoPage({
  params,
  searchParams,
}: EditCursoPageProps) {
  await requireTecnico();
  const resolvedParams = await params;
  const resolvedSearch = await searchParams;
  const idCurso = parseRouteId(resolvedParams.id);

  const supabase = await createSupabaseServerClient();
  const { data: curso } = await supabase
    .from("curso")
    .select("id_curso, nome, cor_hex")
    .eq("id_curso", idCurso)
    .maybeSingle();

  if (!curso) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/dashboard/cursos"
          className="text-sm text-[color:var(--color-muted)] hover:underline"
        >
          Voltar para cursos
        </Link>
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
          Editar curso
        </h1>
      </div>

      <FeedbackBanner error={resolvedSearch.error} message={resolvedSearch.message} />

      <Card className="max-w-xl p-5 sm:p-6">
        <form action={updateCurso} className="space-y-3">
          <input type="hidden" name="id_curso" value={curso.id_curso} />
          <Input name="nome" defaultValue={curso.nome} required />
          <Input name="cor_hex" defaultValue={curso.cor_hex ?? ""} />
          <button className="h-11 w-full rounded-[var(--radius-lg)] bg-[color:var(--color-accent)] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(31,76,216,0.22)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(31,76,216,0.26)] active:translate-y-0">
            Salvar alterações
          </button>
        </form>
      </Card>
    </div>
  );
}
