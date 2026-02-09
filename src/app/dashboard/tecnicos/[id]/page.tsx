import Link from "next/link";
import { notFound } from "next/navigation";

import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { parseRouteId } from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { updateTecnico } from "../actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface EditTecnicoPageProps {
  params: Params;
  searchParams: SearchParams;
}

export default async function EditTecnicoPage({
  params,
  searchParams,
}: EditTecnicoPageProps) {
  const session = await requireTecnico();
  const resolvedParams = await params;
  const resolvedSearch = await searchParams;
  const idTec = parseRouteId(resolvedParams.id);
  const supabase = await createSupabaseServerClient();

  const { data: tecnico } = await supabase
    .from("tecnico")
    .select("id_tec, nome_tec, ativo, auth_user_id, tecnico_email(email)")
    .eq("id_tec", idTec)
    .maybeSingle();

  if (!tecnico) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href="/dashboard/tecnicos"
          className="text-sm text-[color:var(--color-muted)] hover:underline"
        >
          Voltar para técnicos
        </Link>
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
          Editar técnico
        </h1>
      </div>

      <FeedbackBanner error={resolvedSearch.error} message={resolvedSearch.message} />

      <Card className="max-w-xl p-5 sm:p-6">
        <form action={updateTecnico} className="space-y-3">
          <input type="hidden" name="id_tec" value={tecnico.id_tec} />
          <Input name="nome_tec" defaultValue={tecnico.nome_tec} required />
          <Input
            defaultValue={tecnico.tecnico_email?.[0]?.email ?? ""}
            disabled
            aria-label="E-mail"
          />
          <label className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-sm">
            <input
              type="checkbox"
              name="ativo"
              defaultChecked={tecnico.ativo}
              disabled={session.tecnico.id_tec === tecnico.id_tec}
            />
            Técnico ativo
          </label>
          {session.tecnico.id_tec === tecnico.id_tec ? (
            <p className="text-xs text-[color:var(--color-muted)]">
              Seu próprio usuário não pode ser desativado por segurança.
            </p>
          ) : null}
          <button className="h-11 w-full rounded-[var(--radius-lg)] bg-[color:var(--color-accent)] text-sm font-semibold text-white shadow-[0_10px_24px_rgba(31,76,216,0.22)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(31,76,216,0.26)] active:translate-y-0">
            Salvar alterações
          </button>
        </form>
      </Card>
    </div>
  );
}
