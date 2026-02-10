import Link from "next/link";
import { notFound } from "next/navigation";

import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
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
          className="inline-flex items-center gap-2 text-sm text-[color:var(--color-muted)] transition hover:text-[color:var(--color-fg)] hover:underline"
        >
          <Icons.arrowLeft aria-hidden="true" className="h-4 w-4" />
          Voltar para cursos
        </Link>
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
          Editar curso
        </h1>
      </div>

      <FeedbackBanner error={resolvedSearch.error} message={resolvedSearch.message} />

      <Card className="max-w-xl p-5 sm:p-6">
        <ConfirmActionForm
          action={updateCurso}
          confirmTitle="Salvar alterações do curso?"
          confirmDescription="Confirme para atualizar os dados do curso."
          confirmLabel="Salvar"
          cancelLabel="Cancelar"
          className="space-y-3"
        >
          <input type="hidden" name="id_curso" value={curso.id_curso} />
          <Input aria-label="Nome do curso" name="nome" defaultValue={curso.nome} required />
          <Input aria-label="Cor (hex)" name="cor_hex" defaultValue={curso.cor_hex ?? ""} />
          <Button type="submit" className="w-full">
            <Icons.check aria-hidden="true" className="h-5 w-5" />
            Salvar alterações
          </Button>
        </ConfirmActionForm>
      </Card>
    </div>
  );
}
