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

import { updateProfessor } from "../actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface EditProfessorPageProps {
  params: Params;
  searchParams: SearchParams;
}

export default async function EditProfessorPage({
  params,
  searchParams,
}: EditProfessorPageProps) {
  await requireTecnico();
  const resolvedParams = await params;
  const resolvedSearch = await searchParams;
  const idProf = parseRouteId(resolvedParams.id);

  const supabase = await createSupabaseServerClient();
  const { data: professor } = await supabase
    .from("professor")
    .select("id_prof, nome, email, professor_telefone(telefone)")
    .eq("id_prof", idProf)
    .maybeSingle();

  if (!professor) {
    notFound();
  }

  const phonesText =
    professor.professor_telefone?.map((item) => item.telefone).join("\n") ?? "";

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/dashboard/professores"
          className="inline-flex items-center gap-2 text-sm text-[color:var(--color-muted)] transition hover:text-[color:var(--color-fg)] hover:underline"
        >
          <Icons.arrowLeft aria-hidden="true" className="h-4 w-4" />
          Voltar para professores
        </Link>
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
          Editar professor
        </h1>
      </div>

      <FeedbackBanner error={resolvedSearch.error} message={resolvedSearch.message} />

      <Card className="max-w-xl p-5 sm:p-6">
        <ConfirmActionForm
          action={updateProfessor}
          confirmTitle="Salvar alterações do professor?"
          confirmDescription="Confirme para atualizar nome, e-mail e telefones."
          confirmLabel="Salvar"
          cancelLabel="Cancelar"
          className="space-y-3"
        >
          <input type="hidden" name="id_prof" value={professor.id_prof} />
          <Input aria-label="Nome do professor" name="nome" defaultValue={professor.nome} required />
          <Input
            aria-label="E-mail (opcional)"
            name="email"
            type="email"
            defaultValue={professor.email ?? ""}
            placeholder="email@instituicao.com (opcional)"
          />
          <textarea
            aria-label="Telefones (opcional)"
            name="telefones"
            defaultValue={phonesText}
            className="min-h-24 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
            placeholder={"Telefones (opcional)\nUm por linha ou separados por vírgula"}
          />
          <Button type="submit" className="w-full">
            <Icons.check aria-hidden="true" className="h-5 w-5" />
            Salvar alterações
          </Button>
        </ConfirmActionForm>
      </Card>
    </div>
  );
}
