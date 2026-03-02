import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  buildTurmaBaseLabel,
  buildTurmaLabelMap,
  type TurmaLabelInput,
} from "@/lib/turma-label";

import { createAula } from "../actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  mes?: string;
  data?: string;
}>;

interface NewAulaPageProps {
  searchParams: SearchParams;
}

function normalizeMonth(value: string | undefined) {
  if (value && /^\d{4}-\d{2}$/.test(value)) {
    return value;
  }

  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function normalizeDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }

  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return undefined;
  }

  return value;
}

const subtleBlueButtonClass =
  "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)] shadow-sm hover:border-[color:var(--tone-info-border)] hover:bg-[color:var(--tone-info-bg)] hover:text-[color:var(--tone-info-fg)] hover:brightness-95 hover:shadow-md";

export default async function NewAulaPage({ searchParams }: NewAulaPageProps) {
  await requireTecnico();
  const params = await searchParams;
  const selectedDate = normalizeDate(params.data);
  const monthKey = normalizeMonth(params.mes ?? selectedDate?.slice(0, 7));
  const backHref = `/dashboard/aulas?mes=${monthKey}`;
  const returnToQuery = new URLSearchParams();
  returnToQuery.set("mes", monthKey);
  if (selectedDate) {
    returnToQuery.set("data", selectedDate);
  }
  const returnTo = `/dashboard/aulas/nova?${returnToQuery.toString()}`;

  const supabase = await createSupabaseServerClient();
  const [{ data: turmas }, { data: laboratorios }] = await Promise.all([
    supabase
      .from("turma")
      .select(
        "id_turma, codigo_turma, ano, semestre_letivo, turno, disciplina:id_disciplina(nome), turma_professor(professor:id_prof(nome))",
      )
      .order("id_turma", { ascending: false }),
    supabase.from("laboratorio").select("id_lab, nome_lab").order("nome_lab"),
  ]);

  const turmaLabels = buildTurmaLabelMap((turmas ?? []) as TurmaLabelInput[], {
    includeProfessor: true,
  });
  const todayIso = new Date().toISOString().slice(0, 10);
  const defaultDate = selectedDate ?? todayIso;

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Cadastrar aula"
        description="Tela dedicada ao cadastro. A agenda principal permanece focada na visualização e na edição rápida."
        backHref={backHref}
        backLabel="Voltar para agenda"
      />
      <FeedbackBanner error={params.error} message={params.message} />

      <Card className="max-w-2xl p-5 sm:p-6">
        <form action={createAula} className="space-y-3">
          <input type="hidden" name="return_to" value={returnTo} />

          <FkAutocomplete
            name="turma_search"
            placeholder="Digite a turma (nome ou #ID)"
            options={(turmas ?? []).map(
              (turma) =>
                `${turmaLabels.get(turma.id_turma) ?? buildTurmaBaseLabel(turma, { includeProfessor: true })} | #${turma.id_turma}`,
            )}
            required
          />

          <FkAutocomplete
            name="lab_search"
            placeholder="Digite o laboratório (nome ou #ID)"
            options={(laboratorios ?? []).map((lab) => `${lab.nome_lab} | #${lab.id_lab}`)}
            required
          />

          <Input type="date" name="data_aula" defaultValue={defaultDate} required />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input type="time" name="inicio_aula" required />
            <Input type="time" name="fim_aula" required />
          </div>

          <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3">
            <label
              htmlFor="nova-aula-cor"
              className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--color-muted)]"
            >
              Cor da aula
            </label>
            <div className="mt-2 flex items-center gap-3">
              <input
                id="nova-aula-cor"
                type="color"
                name="cor_hex"
                defaultValue="#111111"
                className="h-10 w-14 cursor-pointer rounded-md border border-[color:var(--color-border)] bg-transparent"
              />
              <p className="text-xs text-[color:var(--color-muted)]">
                Essa cor será usada na agenda mensal.
              </p>
            </div>
          </div>

          <textarea
            name="observacoes"
            className="min-h-28 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
            placeholder="Observações da aula (opcional)"
          />

          <Button
            type="submit"
            variant="secondary"
            className={`w-full sm:w-auto ${subtleBlueButtonClass}`}
          >
            <Icons.plus aria-hidden="true" className="h-5 w-5" />
            Cadastrar aula
          </Button>
        </form>
      </Card>
    </div>
  );
}
