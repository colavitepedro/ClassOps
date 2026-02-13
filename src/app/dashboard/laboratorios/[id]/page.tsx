import Link from "next/link";
import { notFound } from "next/navigation";

import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { parseRouteId } from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildTecnicoLabelMap } from "@/lib/tecnico-label";

import { updateLaboratorio } from "../actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface EditLaboratorioPageProps {
  params: Params;
  searchParams: SearchParams;
}

export default async function EditLaboratorioPage({
  params,
  searchParams,
}: EditLaboratorioPageProps) {
  const session = await requireTecnico();
  const isAdmin = session.tecnico.is_admin;
  const resolvedParams = await params;
  const resolvedSearch = await searchParams;
  const idLab = parseRouteId(resolvedParams.id);

  const supabase = await createSupabaseServerClient();
  const [{ data: laboratorio }, tecnicosResult] = await Promise.all([
    supabase
      .from("laboratorio")
      .select("id_lab, nome_lab, local_lab, ramal_lab, id_tec_responsavel")
      .eq("id_lab", idLab)
      .maybeSingle(),
    isAdmin
      ? supabase.from("tecnico").select("id_tec, nome_tec").eq("ativo", true).order("nome_tec")
      : Promise.resolve({ data: [] as Array<{ id_tec: number; nome_tec: string }> }),
  ]);
  const tecnicos = tecnicosResult.data ?? [];
  const tecnicoLabelMap = buildTecnicoLabelMap(tecnicos);
  const selectedTecnico = tecnicos.find(
    (tecnico) => tecnico.id_tec === laboratorio?.id_tec_responsavel,
  );

  if (!laboratorio) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/dashboard/laboratorios"
          className="inline-flex items-center gap-2 text-sm text-[color:var(--color-muted)] transition hover:text-[color:var(--color-fg)] hover:underline"
        >
          <Icons.arrowLeft aria-hidden="true" className="h-4 w-4" />
          Voltar para laboratórios
        </Link>
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
          Editar laboratório
        </h1>
      </div>

      <FeedbackBanner error={resolvedSearch.error} message={resolvedSearch.message} />

      <Card className="max-w-xl p-5 sm:p-6">
        <ConfirmActionForm
          action={updateLaboratorio}
          confirmTitle="Salvar alterações do laboratório?"
          confirmDescription="Confirme para atualizar os dados do laboratório."
          confirmLabel="Salvar"
          cancelLabel="Cancelar"
          className="space-y-3"
        >
          <input type="hidden" name="id_lab" value={laboratorio.id_lab} />
          <Input
            aria-label="Nome do laboratório"
            name="nome_lab"
            defaultValue={laboratorio.nome_lab}
            required
          />
          <Input
            aria-label="Local (opcional)"
            name="local_lab"
            defaultValue={laboratorio.local_lab ?? ""}
          />
          <Input
            aria-label="Ramal (opcional)"
            name="ramal_lab"
            defaultValue={laboratorio.ramal_lab ?? ""}
          />
          {isAdmin ? (
            <div className="space-y-1">
              <FkAutocomplete
                name="tecnico_search"
                aria-label="Técnico responsável"
                defaultValue={
                  selectedTecnico
                    ? `${tecnicoLabelMap.get(selectedTecnico.id_tec) ?? selectedTecnico.nome_tec} | #${selectedTecnico.id_tec}`
                    : ""
                }
                placeholder="Digite o técnico responsável (opcional)"
                options={tecnicos.map(
                  (tecnico) =>
                    `${tecnicoLabelMap.get(tecnico.id_tec) ?? tecnico.nome_tec} | #${tecnico.id_tec}`,
                )}
              />
            </div>
          ) : (
            <Input
              value={session.tecnico.nome_tec}
              disabled
              aria-label="Técnico responsável"
            />
          )}
          <Button type="submit" className="w-full">
            <Icons.check aria-hidden="true" className="h-5 w-5" />
            Salvar alterações
          </Button>
        </ConfirmActionForm>
      </Card>
    </div>
  );
}
