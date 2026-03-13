import Link from "next/link";
import { notFound } from "next/navigation";

import { BackLink } from "@/components/crud/BackLink";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { requireTecnico } from "@/lib/auth";
import { parseRouteId } from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildTurmaBaseLabel } from "@/lib/turma-label";

import { deleteAula } from "../actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{
  error?: string;
  message?: string;
  mes?: string;
}>;

interface AulaDetailsPageProps {
  params: Params;
  searchParams: SearchParams;
}

interface AulaDetailRow {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  fim_aula: string;
  cor_hex: string | null;
  observacoes: string | null;
  turma: {
    id_turma: number;
    codigo_turma: string;
    ano: number;
    semestre_letivo: number;
    turno: string | null;
    cor_hex?: string | null;
    curso?: { nome: string | null } | null;
    disciplina?: { nome: string | null } | null;
    turma_professor?: Array<{
      papel?: string | null;
      professor?: { nome: string | null; email?: string | null } | null;
    }> | null;
  } | null;
  laboratorio: {
    id_lab: number;
    nome_lab: string;
    local_lab: string | null;
    ramal_lab: string | null;
    tecnico?: { nome_tec: string | null } | null;
  } | null;
}

function isMissingTurmaColorColumnError(message: string | undefined) {
  return (message ?? "").toLowerCase().includes("cor_hex");
}

async function fetchAulaDetailsWithTurmaColor(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  idAula: number,
) {
  const selectWithTurmaColor =
    "id_aula, data_aula, inicio_aula, fim_aula, cor_hex, observacoes, turma:id_turma(id_turma,codigo_turma,ano,semestre_letivo,turno,cor_hex,curso:id_curso(nome),disciplina:id_disciplina(nome),turma_professor(papel,professor:id_prof(nome,email))), laboratorio:id_lab(id_lab,nome_lab,local_lab,ramal_lab,tecnico:id_tec_responsavel(nome_tec))";
  const withColor = await supabase
    .from("aula")
    .select(selectWithTurmaColor)
    .eq("id_aula", idAula)
    .maybeSingle();

  if (!withColor.error) {
    return {
      aula: (withColor.data ?? null) as AulaDetailRow | null,
      warning: null as string | null,
      error: null as string | null,
    };
  }

  if (!isMissingTurmaColorColumnError(withColor.error.message)) {
    return {
      aula: null as AulaDetailRow | null,
      warning: null as string | null,
      error: withColor.error.message,
    };
  }

  const selectFallback =
    "id_aula, data_aula, inicio_aula, fim_aula, cor_hex, observacoes, turma:id_turma(id_turma,codigo_turma,ano,semestre_letivo,turno,curso:id_curso(nome),disciplina:id_disciplina(nome),turma_professor(papel,professor:id_prof(nome,email))), laboratorio:id_lab(id_lab,nome_lab,local_lab,ramal_lab,tecnico:id_tec_responsavel(nome_tec))";
  const fallback = await supabase
    .from("aula")
    .select(selectFallback)
    .eq("id_aula", idAula)
    .maybeSingle();

  if (fallback.error) {
    return {
      aula: null as AulaDetailRow | null,
      warning: null as string | null,
      error: fallback.error.message,
    };
  }

  const aula = fallback.data
    ? ({
        ...fallback.data,
        turma: fallback.data.turma
          ? {
              ...fallback.data.turma,
              cor_hex: fallback.data.cor_hex ?? "#111111",
            }
          : null,
      } as AulaDetailRow)
    : null;

  return {
    aula,
    warning:
      "Cor da turma indisponível no schema atual. Aplicando fallback até rodar as migrations pendentes.",
    error: null as string | null,
  };
}

function normalizeMonth(value: string | undefined) {
  if (value && /^\d{4}-\d{2}$/.test(value)) {
    return value;
  }
  return null;
}

function formatDateFullPtBR(dateIso: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "full" }).format(
    new Date(`${dateIso}T00:00:00`),
  );
}

function formatDateShortPtBR(dateIso: string) {
  return new Intl.DateTimeFormat("pt-BR").format(
    new Date(`${dateIso}T00:00:00`),
  );
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(value);
}

function statusTag(dateIso: string) {
  const today = new Date().toISOString().slice(0, 10);

  if (dateIso === today) {
    return {
      label: "Hoje",
      className:
        "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]",
    };
  }

  if (dateIso > today) {
    return {
      label: "Futura",
      className:
        "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
    };
  }

  return {
    label: "Concluída",
    className:
      "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
  };
}

function movementTag(tipo: "E" | "S" | "A", direcao: string | null) {
  if (tipo === "E") {
    return {
      label: "Entrada",
      className:
        "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
    };
  }

  if (tipo === "S") {
    return {
      label: "Saída",
      className:
        "border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] text-[color:var(--tone-danger-fg)]",
    };
  }

  return {
    label: `Ajuste ${direcao ?? ""}`.trim(),
    className:
      "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
  };
}

export default async function AulaDetailsPage({
  params,
  searchParams,
}: AulaDetailsPageProps) {
  await requireTecnico();
  const resolvedParams = await params;
  const resolvedSearch = await searchParams;
  const idAula = parseRouteId(resolvedParams.id);
  const supabase = await createSupabaseServerClient();

  const [aulaResponse, { data: itens }, { data: movimentacoes }] =
    await Promise.all([
      fetchAulaDetailsWithTurmaColor(supabase, idAula),
      supabase
        .from("aula_item")
        .select(
          "id_item, qtd_planejada, qtd_usada, item:id_item(nome_item, unidade_medida, tipo_controle)",
        )
        .eq("id_aula", idAula)
        .order("id_item"),
      supabase
        .from("movimentacao_estoque")
        .select(
          "id_movimentacao, data_movimentacao, tipo_movimentacao, direcao_ajuste, qtd_movimentacao, observacao, tecnico:id_tec(nome_tec), estoque_item:fk_mov_estoque_item(estoque:id_estoque(laboratorio:id_lab(nome_lab)), item:id_item(nome_item,unidade_medida,tipo_controle))",
        )
        .eq("id_aula", idAula)
        .order("data_movimentacao", { ascending: false })
        .limit(20),
    ]);
  const aula = aulaResponse.aula;

  if (!aula) {
    notFound();
  }

  const monthKey = normalizeMonth(resolvedSearch.mes);
  const backHref = monthKey
    ? `/dashboard/aulas?mes=${monthKey}`
    : "/dashboard/aulas";

  const tag = statusTag(aula.data_aula);
  const start = aula.inicio_aula.slice(0, 5);
  const end = aula.fim_aula.slice(0, 5);

  const turma = aula.turma;
  const laboratorio = aula.laboratorio;
  const disciplinaNome = turma?.disciplina?.nome ?? "Sem disciplina";
  const cursoNome = turma?.curso?.nome ?? "Sem curso";
  const professorNome =
    turma?.turma_professor?.[0]?.professor?.nome ?? "Sem professor";
  const professorEmail = turma?.turma_professor?.[0]?.professor?.email ?? null;
  const aulaCor = turma?.cor_hex ?? aula.cor_hex ?? "#111111";
  const tecnicoNome = laboratorio?.tecnico?.nome_tec ?? "Não definido";

  const totalPlanejado = (itens ?? []).reduce(
    (acc, row) => acc + Number(row.qtd_planejada ?? 0),
    0,
  );
  const totalUsado = (itens ?? []).reduce(
    (acc, row) => acc + Number(row.qtd_usada ?? 0),
    0,
  );
  const mergedMessage = [resolvedSearch.message, aulaResponse.warning]
    .filter(Boolean)
    .join(" ");
  const mergedError = resolvedSearch.error ?? aulaResponse.error ?? undefined;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <BackLink href={backHref} label="Voltar para agenda" />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--color-muted)]">
              Aula #{aula.id_aula}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
                {turma ? buildTurmaBaseLabel(turma) : "Turma"}
              </h1>
              <span
                className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${tag.className}`}
              >
                {tag.label}
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-1 text-xs font-semibold text-[color:var(--color-muted)]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: aulaCor }}
                />
                {aulaCor}
              </span>
            </div>
            <p className="text-sm text-[color:var(--color-muted)]">
              {formatDateFullPtBR(aula.data_aula)} | {start}-{end}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/dashboard/aulas/${aula.id_aula}/editar${monthKey ? `?mes=${monthKey}` : ""}`}
              className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-fg)] transition hover:border-[color:var(--color-fg)]"
            >
              <Icons.pencil aria-hidden="true" className="h-4 w-4" />
              Editar
            </Link>

            <ConfirmActionForm
              action={deleteAula}
              confirmTitle="Excluir esta aula?"
              confirmDescription="Esta ação é permanente. As movimentações de estoque vinculadas serão preservadas no histórico."
              confirmLabel="Excluir"
              cancelLabel="Cancelar"
              tone="danger"
            >
              <input type="hidden" name="id_aula" value={aula.id_aula} />
              {monthKey ? (
                <input type="hidden" name="mes" value={monthKey} />
              ) : null}
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-danger)]/40 bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-danger)] transition hover:border-[color:var(--color-danger)]"
              >
                <Icons.trash aria-hidden="true" className="h-4 w-4" />
                Excluir
              </button>
            </ConfirmActionForm>
          </div>
        </div>
      </div>

      <FeedbackBanner
        error={mergedError}
        message={mergedMessage || undefined}
      />

      <section className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                Consulta da aula
              </h2>
              <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                Informações completas para conferência antes de editar ou
                remover.
              </p>
            </div>
            <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-sm">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Resumo
              </p>
              <p className="mt-2 text-sm text-[color:var(--color-fg)]">
                {formatDateShortPtBR(aula.data_aula)} {start}-{end}
              </p>
              <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                {laboratorio?.nome_lab ?? "Laboratório"} | {disciplinaNome}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Turma
              </p>
              <p className="mt-2 text-sm font-semibold text-[color:var(--color-fg)]">
                {turma ? buildTurmaBaseLabel(turma) : "-"}
              </p>
              <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                Curso: {cursoNome}
              </p>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Professor
              </p>
              <p className="mt-2 text-sm font-semibold text-[color:var(--color-fg)]">
                {professorNome}
              </p>
              <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                {turma?.turma_professor?.[0]?.papel ?? "Titular"}
                {professorEmail ? ` | ${professorEmail}` : ""}
              </p>
            </div>

            <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                Laboratório
              </p>
              <p className="mt-2 text-sm font-semibold text-[color:var(--color-fg)]">
                {laboratorio?.nome_lab ?? "-"}
              </p>
              <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                {laboratorio?.local_lab ??
                  laboratorio?.ramal_lab ??
                  "Local não informado"}{" "}
                | Técnico: {tecnicoNome}
              </p>
            </div>
          </div>

          <div className="mt-3 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              Observações
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm text-[color:var(--color-fg)]">
              {aula.observacoes?.trim().length
                ? aula.observacoes
                : "Sem observações registradas."}
            </p>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                  Itens vinculados
                </h2>
                <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                  Planejado vs usado (aula_item)
                </p>
              </div>
              <div className="text-right text-xs text-[color:var(--color-muted)]">
                <p>
                  Planejado:{" "}
                  <strong className="text-[color:var(--color-fg)]">
                    {formatNumber(totalPlanejado)}
                  </strong>
                </p>
                <p>
                  Usado:{" "}
                  <strong className="text-[color:var(--color-fg)]">
                    {formatNumber(totalUsado)}
                  </strong>
                </p>
              </div>
            </div>

            {itens && itens.length > 0 ? (
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                      <th className="px-2 py-2 font-medium">Item</th>
                      <th className="px-2 py-2 font-medium">Planejado</th>
                      <th className="px-2 py-2 font-medium">Usado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {itens.map((row) => (
                      <tr
                        key={row.id_item}
                        className="border-b border-[color:var(--color-border)] last:border-b-0"
                      >
                        <td className="px-2 py-3 font-medium">
                          {row.item?.nome_item ?? "-"}
                          <span className="ml-2 text-xs text-[color:var(--color-muted)]">
                            ({row.item?.unidade_medida ?? "-"})
                          </span>
                        </td>
                        <td className="px-2 py-3">
                          {formatNumber(Number(row.qtd_planejada ?? 0))}
                        </td>
                        <td className="px-2 py-3">
                          {formatNumber(Number(row.qtd_usada ?? 0))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-4 text-sm text-[color:var(--color-muted)]">
                Nenhum item vinculado a esta aula.
              </p>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                  Movimentações de estoque
                </h2>
                <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                  Vínculos por id_aula (últimos 20 registros).
                </p>
              </div>
              <span className="text-sm text-[color:var(--color-muted)]">
                {movimentacoes?.length ?? 0} registros
              </span>
            </div>

            {movimentacoes && movimentacoes.length > 0 ? (
              <div className="mt-4 space-y-3">
                {movimentacoes.map((mov) => {
                  const tag = movementTag(
                    mov.tipo_movimentacao,
                    mov.direcao_ajuste,
                  );
                  const item = mov.estoque_item?.item;
                  const labName =
                    mov.estoque_item?.estoque?.laboratorio?.nome_lab ?? "-";

                  return (
                    <div
                      key={mov.id_movimentacao}
                      className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                          {item?.nome_item ?? "-"}
                          <span className="ml-2 text-xs text-[color:var(--color-muted)]">
                            ({item?.unidade_medida ?? "-"})
                          </span>
                        </p>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tag.className}`}
                        >
                          {tag.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                        {formatDateTime(mov.data_movimentacao)} | Lab: {labName}{" "}
                        | Responsável: {mov.tecnico?.nome_tec ?? "-"}
                      </p>
                      <p className="mt-2 text-sm text-[color:var(--color-fg)]">
                        Qtd.:{" "}
                        <strong>
                          {formatNumber(Number(mov.qtd_movimentacao ?? 0))}
                        </strong>
                      </p>
                      {mov.observacao ? (
                        <p className="mt-2 whitespace-pre-wrap text-xs text-[color:var(--color-muted)]">
                          Obs.: {mov.observacao}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 text-sm text-[color:var(--color-muted)]">
                Nenhuma movimentação vinculada a esta aula.
              </p>
            )}
          </Card>
        </div>
      </section>
    </div>
  );
}
