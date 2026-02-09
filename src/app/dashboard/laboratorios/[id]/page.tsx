import Link from "next/link";
import { notFound } from "next/navigation";

import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { parseRouteId } from "@/lib/dashboard";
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
  await requireTecnico();
  const resolvedParams = await params;
  const resolvedSearch = await searchParams;
  const idLab = parseRouteId(resolvedParams.id);

  const supabase = await createSupabaseServerClient();
  const [{ data: laboratorio }, { data: tecnicos }] = await Promise.all([
    supabase
      .from("laboratorio")
      .select("id_lab, nome_lab, local_lab, ramal_lab, id_tec_responsavel")
      .eq("id_lab", idLab)
      .maybeSingle(),
    supabase.from("tecnico").select("id_tec, nome_tec").eq("ativo", true).order("nome_tec"),
  ]);

  if (!laboratorio) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/dashboard/laboratorios"
          className="text-sm text-[color:var(--color-muted)] hover:underline"
        >
          Voltar para laboratórios
        </Link>
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
          Editar laboratório
        </h1>
      </div>

      <FeedbackBanner error={resolvedSearch.error} message={resolvedSearch.message} />

      <Card className="max-w-xl p-5 sm:p-6">
        <form action={updateLaboratorio} className="space-y-3">
          <input type="hidden" name="id_lab" value={laboratorio.id_lab} />
          <Input name="nome_lab" defaultValue={laboratorio.nome_lab} required />
          <Input name="local_lab" defaultValue={laboratorio.local_lab ?? ""} />
          <Input name="ramal_lab" defaultValue={laboratorio.ramal_lab ?? ""} />
          <select
            name="id_tec_responsavel"
            className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
            defaultValue={laboratorio.id_tec_responsavel ?? ""}
          >
            <option value="">Sem técnico responsável</option>
            {tecnicos?.map((tecnico) => (
              <option key={tecnico.id_tec} value={tecnico.id_tec}>
                {tecnico.nome_tec}
              </option>
            ))}
          </select>
          <button className="h-11 w-full rounded-[var(--radius-lg)] bg-[color:var(--color-accent)] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(31,76,216,0.22)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(31,76,216,0.26)] active:translate-y-0">
            Salvar alterações
          </button>
        </form>
      </Card>
    </div>
  );
}
