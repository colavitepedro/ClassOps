import Link from "next/link";
import { notFound } from "next/navigation";

import { AulaMaterialsEditor } from "@/components/aulas/AulaMaterialsEditor";
import { BackLink } from "@/components/crud/BackLink";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { requireTecnico } from "@/lib/auth";
import { parseRouteId } from "@/lib/dashboard";
import { formatItemLookupValue } from "@/lib/lookups";
import { runSupabaseRpc } from "@/lib/supabase/rpc";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildTurmaBaseLabel } from "@/lib/turma-label";

import { deleteAula, saveAulaMateriais, syncAulaStockUsage } from "../actions";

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

type AulaMaterialOperationalRow = {
  id_item: number;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: "A" | "B" | "C";
  qtd_planejada: number | string;
  qtd_usada: number | string;
  qtd_sincronizada: number | string;
  saldo_atual_lab: number | string;
  divergencia: number | string;
};

type MovimentacaoRow = {
  id_movimentacao: number;
  data_movimentacao: string;
  tipo_movimentacao: "E" | "S" | "A";
  direcao_ajuste: string | null;
  qtd_movimentacao: number | string;
  observacao: string | null;
  origem_movimentacao: "manual" | "aula_sync";
  aula_snapshot: {
    label?: string | null;
  } | null;
  tecnico: { nome_tec: string } | null;
  estoque_item: {
    estoque: {
      laboratorio: { nome_lab: string } | null;
    } | null;
    item: {
      nome_item: string;
      unidade_medida: string;
    } | null;
  } | null;
};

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

function originTag(origem: "manual" | "aula_sync") {
  if (origem === "aula_sync") {
    return {
      label: "Sincronização da aula",
      className:
        "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]",
    };
  }

  return {
    label: "Manual",
    className:
      "border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-muted)]",
  };
}

function toNumber(value: number | string | null | undefined) {
  return Number(value ?? 0);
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

  const [aulaResponse, materialResult, { data: movimentacoes }] = await Promise.all([
    fetchAulaDetailsWithTurmaColor(supabase, idAula),
    runSupabaseRpc<AulaMaterialOperationalRow>(supabase, "list_aula_item_operacional", {
      p_id_aula: idAula,
    }),
    supabase
      .from("movimentacao_estoque")
      .select(
        "id_movimentacao, data_movimentacao, tipo_movimentacao, direcao_ajuste, qtd_movimentacao, observacao, origem_movimentacao, aula_snapshot, tecnico:id_tec(nome_tec), estoque_item:fk_mov_estoque_item(estoque:id_estoque(laboratorio:id_lab(nome_lab)), item:id_item(nome_item,unidade_medida))",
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

  const materialRows = materialResult.data;
  const totalPlanejado = materialRows.reduce(
    (acc, row) => acc + toNumber(row.qtd_planejada),
    0,
  );
  const totalUsado = materialRows.reduce(
    (acc, row) => acc + toNumber(row.qtd_usada),
    0,
  );
  const totalSincronizado = materialRows.reduce(
    (acc, row) => acc + toNumber(row.qtd_sincronizada),
    0,
  );
  const totalPendente = materialRows.reduce(
    (acc, row) => acc + Math.abs(toNumber(row.divergencia)),
    0,
  );
  const hasPendingSync = materialRows.some(
    (row) => Math.abs(toNumber(row.divergencia)) > 0.0001,
  );
  const materialsEditorRows = materialRows.map((row) => ({
    ...row,
    qtd_planejada: toNumber(row.qtd_planejada),
    qtd_usada: toNumber(row.qtd_usada),
    qtd_sincronizada: toNumber(row.qtd_sincronizada),
    saldo_atual_lab: toNumber(row.saldo_atual_lab),
    divergencia: toNumber(row.divergencia),
    item_label:
      formatItemLookupValue({
        id_item: row.id_item,
        nome_item: row.nome_item,
        unidade_medida: row.unidade_medida,
        tipo_controle: row.tipo_controle,
      }) ?? `${row.nome_item} | #${row.id_item}`,
  }));
  const mergedMessage = [resolvedSearch.message, aulaResponse.warning]
    .filter(Boolean)
    .join(" ");
  const mergedError =
    resolvedSearch.error ??
    materialResult.error ??
    aulaResponse.error ??
    undefined;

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
              Editar metadados
            </Link>

            <ConfirmActionForm
              action={deleteAula}
              confirmTitle="Excluir esta aula?"
              confirmDescription="Esta ação é permanente. A exclusão só será permitida se não houver pendência de sincronização dos materiais."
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

      <section className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                Consulta da aula
              </h2>
              <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                Informações operacionais e contexto acadêmico da reserva.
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
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                  Materiais e baixa de estoque
                </h2>
                <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                  Salve os materiais usados e sincronize o estoque apenas quando quiser aplicar o delta.
                </p>
              </div>
              <div className="grid gap-2 text-right text-xs text-[color:var(--color-muted)]">
                <span>
                  Planejado:{" "}
                  <strong className="text-[color:var(--color-fg)]">
                    {formatNumber(totalPlanejado)}
                  </strong>
                </span>
                <span>
                  Usado:{" "}
                  <strong className="text-[color:var(--color-fg)]">
                    {formatNumber(totalUsado)}
                  </strong>
                </span>
                <span>
                  Sincronizado:{" "}
                  <strong className="text-[color:var(--color-fg)]">
                    {formatNumber(totalSincronizado)}
                  </strong>
                </span>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
                  Pendência total
                </p>
                <p
                  className={`mt-1 text-lg font-semibold ${
                    hasPendingSync
                      ? "text-[color:var(--tone-warning-fg)]"
                      : "text-[color:var(--tone-success-fg)]"
                  }`}
                >
                  {formatNumber(totalPendente)}
                </p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-[color:var(--tone-info-fg)]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em]">
                  Regra
                </p>
                <p className="mt-1 text-sm">
                  Salvar materiais não mexe no estoque. A baixa só acontece ao sincronizar.
                </p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] px-3 py-2 text-[color:var(--tone-warning-fg)]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em]">
                  Atenção
                </p>
                <p className="mt-1 text-sm">
                  A exclusão da aula será bloqueada enquanto houver pendência de sincronização.
                </p>
              </div>
            </div>

            <div className="mt-5">
              <AulaMaterialsEditor
                aulaId={aula.id_aula}
                labId={laboratorio?.id_lab ?? 0}
                monthKey={monthKey}
                action={saveAulaMateriais}
                rows={materialsEditorRows}
                buttonClassName="border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)] shadow-sm hover:brightness-95"
              />
            </div>

            <form action={syncAulaStockUsage} className="mt-4">
              <input type="hidden" name="id_aula" value={aula.id_aula} />
              {monthKey ? <input type="hidden" name="mes" value={monthKey} /> : null}
              <Button type="submit" className="w-full sm:w-auto">
                <Icons.chart aria-hidden="true" className="h-4 w-4" />
                Sincronizar estoque desta aula
              </Button>
            </form>
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                  Movimentações de estoque
                </h2>
                <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                  Últimos 20 registros ligados a esta aula.
                </p>
              </div>
              <span className="text-sm text-[color:var(--color-muted)]">
                {movimentacoes?.length ?? 0} registros
              </span>
            </div>

            {movimentacoes && movimentacoes.length > 0 ? (
              <div className="mt-4 space-y-3">
                {(movimentacoes as MovimentacaoRow[]).map((mov) => {
                  const movement = movementTag(
                    mov.tipo_movimentacao,
                    mov.direcao_ajuste,
                  );
                  const origin = originTag(mov.origem_movimentacao);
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
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${origin.className}`}
                          >
                            {origin.label}
                          </span>
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${movement.className}`}
                          >
                            {movement.label}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                        {formatDateTime(mov.data_movimentacao)} | Lab: {labName} | Responsável:{" "}
                        {mov.tecnico?.nome_tec ?? "-"}
                      </p>
                      <p className="mt-2 text-sm text-[color:var(--color-fg)]">
                        Qtd.:{" "}
                        <strong>
                          {formatNumber(Number(mov.qtd_movimentacao ?? 0))}
                        </strong>
                      </p>
                      {mov.aula_snapshot?.label ? (
                        <p className="mt-2 text-xs text-[color:var(--color-muted)]">
                          Snapshot: {mov.aula_snapshot.label}
                        </p>
                      ) : null}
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
