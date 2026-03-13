import { notFound } from "next/navigation";

import { BackLink } from "@/components/crud/BackLink";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { parseRouteId } from "@/lib/dashboard";
import { getTecnicoLookupLabelById } from "@/lib/lookups";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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
  const { data: laboratorio } = await supabase
    .from("laboratorio")
    .select("id_lab, nome_lab, local_lab, ramal_lab, id_tec_responsavel")
    .eq("id_lab", idLab)
    .maybeSingle();

  if (!laboratorio) {
    notFound();
  }

  const selectedTecnicoLabel =
    isAdmin && laboratorio.id_tec_responsavel
      ? await getTecnicoLookupLabelById(laboratorio.id_tec_responsavel)
      : null;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <BackLink href="/dashboard/laboratorios" label="Voltar para laboratorios" />
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
          Editar laboratorio
        </h1>
      </div>

      <FeedbackBanner error={resolvedSearch.error} message={resolvedSearch.message} />

      <Card className="max-w-xl p-5 sm:p-6">
        <ConfirmActionForm
          action={updateLaboratorio}
          confirmTitle="Salvar alteracoes do laboratorio?"
          confirmDescription="Confirme para atualizar os dados do laboratorio."
          confirmLabel="Salvar"
          cancelLabel="Cancelar"
          className="space-y-3"
        >
          <input type="hidden" name="id_lab" value={laboratorio.id_lab} />
          <Input
            aria-label="Nome do laboratorio"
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
                hiddenInputName="id_tec_responsavel"
                selectedId={laboratorio.id_tec_responsavel}
                selectedLabel={selectedTecnicoLabel}
                lookupEndpoint="/api/lookups/tecnicos"
                aria-label="Tecnico responsavel"
                placeholder="Digite o tecnico responsavel (opcional)"
              />
            </div>
          ) : (
            <Input
              value={session.tecnico.nome_tec}
              disabled
              aria-label="Tecnico responsavel"
            />
          )}
          <Button type="submit" className="w-full">
            <Icons.check aria-hidden="true" className="h-5 w-5" />
            Salvar alteracoes
          </Button>
        </ConfirmActionForm>
      </Card>
    </div>
  );
}
