import Link from "next/link";
import { notFound } from "next/navigation";

import { BackLink } from "@/components/crud/BackLink";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { requireTecnico } from "@/lib/auth";
import { parseRouteId } from "@/lib/dashboard";
import { env } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { runSupabaseRpc } from "@/lib/supabase/rpc";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildTurmaBaseLabel } from "@/lib/turma-label";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{
  from?: string;
  error?: string;
  message?: string;
}>;

interface EstoqueItemDetailPageProps {
  params: Params;
  searchParams: SearchParams;
}

type TipoControle = "A" | "B" | "C";
type TipoMovimentacao = "E" | "S" | "A";

interface ItemBase {
  id_item: number;
  id_tec_criador: number;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: TipoControle;
  criador: { nome_tec: string | null } | null;
}

interface EquipamentoRow {
  id_item: number;
  data_compra: string | null;
  modelo: string | null;
  fabricante: string | null;
  status: string | null;
  num_patrimonio: string;
}

interface ReagenteRow {
  id_item: number;
  forma_fisica: string | null;
  risco: string | null;
  data_validade: string;
  ncm: string | null;
  cas: string | null;
}

interface ConsumivelRow {
  id_item: number;
  tipo_consumivel: string | null;
  descartavel: boolean;
}

interface SaldoRow {
  id_estoque: number;
  quantidade_atual: number | string;
  estoque: {
    id_lab: number;
    laboratorio: { nome_lab: string } | null;
  } | null;
}

interface MovimentacaoRow {
  id_movimentacao: number;
  data_movimentacao: string;
  tipo_movimentacao: TipoMovimentacao;
  direcao_ajuste: string | null;
  qtd_movimentacao: number | string;
  observacao: string | null;
  origem_movimentacao: "manual" | "aula_sync";
  aula_snapshot: { label?: string | null } | null;
  tecnico_nome: string | null;
  id_aula: number | null;
  aula_data: string | null;
  aula_inicio: string | null;
  id_turma: number | null;
  codigo_turma: string | null;
  ano: number | null;
  semestre_letivo: number | null;
  turno: string | null;
  disciplina_nome: string | null;
  id_lab: number | null;
  nome_lab: string | null;
}

interface AulaItemRow {
  id_aula: number;
  qtd_planejada: number | string;
  qtd_usada: number | string;
}

function resolveBackHref(value: string | undefined) {
  if (value && value.startsWith("/dashboard/estoque")) {
    return value;
  }
  return "/dashboard/estoque";
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(value);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(
    new Date(`${value}T00:00:00`),
  );
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function itemTypeTag(tipo: TipoControle) {
  if (tipo === "A") {
    return {
      label: "Equipamento",
      className:
        "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]",
    };
  }

  if (tipo === "B") {
    return {
      label: "Reagente",
      className:
        "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
    };
  }

  return {
    label: "Consumível",
    className:
      "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
  };
}

function movementTag(tipo: TipoMovimentacao, direcao: string | null) {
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

function formatAulaLabel(mov: MovimentacaoRow) {
  if (mov.id_turma && mov.codigo_turma) {
    return buildTurmaBaseLabel({
      codigo_turma: mov.codigo_turma,
      ano: mov.ano,
      semestre_letivo: mov.semestre_letivo,
      turno: mov.turno,
      disciplina: { nome: mov.disciplina_nome },
      turma_professor: null,
    });
  }

  return mov.aula_snapshot?.label ?? "Sem vínculo";
}

function asText(value: string | null | undefined) {
  return value && value.trim().length > 0 ? value : "-";
}

function formatPhysicalState(value: string | null | undefined) {
  const text = asText(value);
  if (text === "-") {
    return text;
  }

  const normalized = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (normalized.includes("liquid")) {
    return "Líquido";
  }

  if (normalized.includes("solid")) {
    return "Sólido";
  }

  return text;
}

export default async function EstoqueItemDetailPage({
  params,
  searchParams,
}: EstoqueItemDetailPageProps) {
  await requireTecnico();
  const resolvedParams = await params;
  const resolvedSearch = await searchParams;
  const idItem = parseRouteId(resolvedParams.id);
  const backHref = resolveBackHref(resolvedSearch.from);
  const supabase = await createSupabaseServerClient();

  const [
    itemResult,
    equipamentoResult,
    reagenteResult,
    consumivelResult,
    saldosResult,
    itensAulaResult,
    movimentacoesResult,
  ] = await Promise.all([
    supabase
      .from("item_estoque")
      .select("id_item, id_tec_criador, nome_item, unidade_medida, tipo_controle, criador:id_tec_criador(nome_tec)")
      .eq("id_item", idItem)
      .maybeSingle(),
    supabase
      .from("equipamento")
      .select("id_item, data_compra, modelo, fabricante, status, num_patrimonio")
      .eq("id_item", idItem)
      .maybeSingle(),
    supabase
      .from("reagente")
      .select("id_item, forma_fisica, risco, data_validade, ncm, cas")
      .eq("id_item", idItem)
      .maybeSingle(),
    supabase
      .from("consumivel")
      .select("id_item, tipo_consumivel, descartavel")
      .eq("id_item", idItem)
      .maybeSingle(),
    supabase
      .from("estoque_item")
      .select("id_estoque, quantidade_atual, estoque:id_estoque(id_lab, laboratorio:id_lab(nome_lab))")
      .eq("id_item", idItem)
      .order("id_estoque", { ascending: true }),
    supabase
      .from("aula_item")
      .select("id_aula, qtd_planejada, qtd_usada")
      .eq("id_item", idItem),
    runSupabaseRpc<MovimentacaoRow>(supabase, "list_movimentacoes_estoque", {
      p_item_id: idItem,
      p_page: 1,
      p_page_size: 40,
    }),
  ]);

  const { data: item, error: itemError } = itemResult;
  const { data: equipamento } = equipamentoResult;
  const { data: reagente } = reagenteResult;
  const { data: consumivel } = consumivelResult;
  const { data: saldos } = saldosResult;
  const { data: itensAula } = itensAulaResult;

  if (itemError || !item) {
    notFound();
  }

  const itemBase = item as ItemBase;
  const itemTag = itemTypeTag(itemBase.tipo_controle);
  const saldosRows = (saldos ?? []) as SaldoRow[];
  const aulaItemRows = (itensAula ?? []) as AulaItemRow[];
  const movimentosRows = movimentacoesResult.data;
  let equipamentoRow = equipamento as EquipamentoRow | null;
  let reagenteRow = reagente as ReagenteRow | null;
  let consumivelRow = consumivel as ConsumivelRow | null;

  const saldoTotal = saldosRows.reduce(
    (acc, row) => acc + Number(row.quantidade_atual ?? 0),
    0,
  );
  const labsComSaldo = saldosRows.filter((row) => Number(row.quantidade_atual ?? 0) > 0).length;
  const aulasVinculadasCount = new Set(aulaItemRows.map((row) => row.id_aula)).size;
  const totalPlanejado = aulaItemRows.reduce(
    (acc, row) => acc + Number(row.qtd_planejada ?? 0),
    0,
  );
  const totalUsado = aulaItemRows.reduce((acc, row) => acc + Number(row.qtd_usada ?? 0), 0);
  const entradasCount = movimentosRows.filter((row) => row.tipo_movimentacao === "E").length;
  const saidasCount = movimentosRows.filter((row) => row.tipo_movimentacao === "S").length;
  const ajustesCount = movimentosRows.filter((row) => row.tipo_movimentacao === "A").length;
  let criadorNome = asText(itemBase.criador?.nome_tec);

  const needsCreatorNameFallback = criadorNome === "-" && itemBase.id_tec_criador > 0;
  const needsTypedDataFallback =
    (itemBase.tipo_controle === "A" && !equipamentoRow) ||
    (itemBase.tipo_controle === "B" && !reagenteRow) ||
    (itemBase.tipo_controle === "C" && !consumivelRow);

  // Some environments keep stricter RLS for specialized stock tables and tecnico names.
  // When that happens, fall back to server-side privileged reads for this already-visible item.
  if (env.SUPABASE_SERVICE_ROLE_KEY && (needsCreatorNameFallback || needsTypedDataFallback)) {
    const admin = createSupabaseAdminClient();

    const creatorPromise = needsCreatorNameFallback
      ? admin.from("tecnico").select("nome_tec").eq("id_tec", itemBase.id_tec_criador).maybeSingle()
      : Promise.resolve({ data: null as { nome_tec: string | null } | null });

    const equipamentoPromise =
      itemBase.tipo_controle === "A" && !equipamentoRow
        ? admin
            .from("equipamento")
            .select("id_item, data_compra, modelo, fabricante, status, num_patrimonio")
            .eq("id_item", idItem)
            .maybeSingle()
        : Promise.resolve({ data: null as EquipamentoRow | null });

    const reagentePromise =
      itemBase.tipo_controle === "B" && !reagenteRow
        ? admin
            .from("reagente")
            .select("id_item, forma_fisica, risco, data_validade, ncm, cas")
            .eq("id_item", idItem)
            .maybeSingle()
        : Promise.resolve({ data: null as ReagenteRow | null });

    const consumivelPromise =
      itemBase.tipo_controle === "C" && !consumivelRow
        ? admin.from("consumivel").select("id_item, tipo_consumivel, descartavel").eq("id_item", idItem).maybeSingle()
        : Promise.resolve({ data: null as ConsumivelRow | null });

    const [creatorResult, equipamentoResult, reagenteResult, consumivelResult] = await Promise.all([
      creatorPromise,
      equipamentoPromise,
      reagentePromise,
      consumivelPromise,
    ]);

    const creatorNameFromAdmin = creatorResult.data?.nome_tec?.trim();
    if (creatorNameFromAdmin) {
      criadorNome = creatorNameFromAdmin;
    }

    if (equipamentoResult.data) {
      equipamentoRow = equipamentoResult.data as EquipamentoRow;
    }

    if (reagenteResult.data) {
      reagenteRow = reagenteResult.data as ReagenteRow;
    }

    if (consumivelResult.data) {
      consumivelRow = consumivelResult.data as ConsumivelRow;
    }
  }

  if (criadorNome === "-" && itemBase.id_tec_criador > 0) {
    criadorNome = `Técnico #${itemBase.id_tec_criador}`;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <BackLink href={backHref} label="Voltar para estoque" />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--color-muted)]">
              Item #{itemBase.id_item}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold text-[color:var(--color-fg)]">
                {itemBase.nome_item}
              </h1>
              <span
                className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${itemTag.className}`}
              >
                {itemTag.label}
              </span>
            </div>
            <p className="text-sm text-[color:var(--color-muted)]">
              Unidade: {itemBase.unidade_medida} | Criador: {criadorNome}
            </p>
          </div>

          <Link
            href={`/dashboard/estoque/consulta?q=${encodeURIComponent(itemBase.nome_item)}`}
            className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-fg)] transition hover:border-[color:var(--color-fg)]"
          >
            <Icons.search aria-hidden="true" className="h-4 w-4" />
            Abrir na consulta
          </Link>
        </div>
      </div>

      <FeedbackBanner
        error={resolvedSearch.error ?? movimentacoesResult.error ?? undefined}
        message={resolvedSearch.message}
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
            Saldo total
          </p>
          <p className="mt-2 text-xl font-semibold text-[color:var(--color-fg)]">
            {formatNumber(saldoTotal)}
          </p>
          <p className="mt-1 text-xs text-[color:var(--color-muted)]">{labsComSaldo} lab(s) com saldo</p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
            Aulas vinculadas
          </p>
          <p className="mt-2 text-xl font-semibold text-[color:var(--color-fg)]">{aulasVinculadasCount}</p>
          <p className="mt-1 text-xs text-[color:var(--color-muted)]">
            Planejado: {formatNumber(totalPlanejado)} | Usado: {formatNumber(totalUsado)}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
            Entradas / Saídas
          </p>
          <p className="mt-2 text-xl font-semibold text-[color:var(--color-fg)]">
            {entradasCount} / {saidasCount}
          </p>
          <p className="mt-1 text-xs text-[color:var(--color-muted)]">Últimas movimentações</p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
            Ajustes
          </p>
          <p className="mt-2 text-xl font-semibold text-[color:var(--color-fg)]">{ajustesCount}</p>
          <p className="mt-1 text-xs text-[color:var(--color-muted)]">Registros de correção de saldo</p>
        </Card>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Dados base do item</h2>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
              <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">ID item</p>
              <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{itemBase.id_item}</p>
            </div>
            <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
              <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Tipo</p>
              <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{itemTag.label}</p>
            </div>
            <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 sm:col-span-2">
              <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Nome</p>
              <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{itemBase.nome_item}</p>
            </div>
            <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
              <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Unidade</p>
              <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{itemBase.unidade_medida}</p>
            </div>
            <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
              <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Criador</p>
              <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{criadorNome}</p>
            </div>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Dados específicos do tipo</h2>
          {itemBase.tipo_controle === "A" ? (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 sm:col-span-2">
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Número patrimônio</p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(equipamentoRow?.num_patrimonio)}</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Modelo</p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(equipamentoRow?.modelo)}</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Fabricante</p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(equipamentoRow?.fabricante)}</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Status</p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(equipamentoRow?.status)}</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Data compra</p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">
                  {equipamentoRow?.data_compra ? formatDate(equipamentoRow.data_compra) : "-"}
                </p>
              </div>
            </div>
          ) : null}

          {itemBase.tipo_controle === "B" ? (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Forma física</p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">
                  {formatPhysicalState(reagenteRow?.forma_fisica)}
                </p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Risco</p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(reagenteRow?.risco)}</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Validade</p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">
                  {reagenteRow?.data_validade ? formatDate(reagenteRow.data_validade) : "-"}
                </p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">NCM</p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(reagenteRow?.ncm)}</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 sm:col-span-2">
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">CAS</p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(reagenteRow?.cas)}</p>
              </div>
            </div>
          ) : null}

          {itemBase.tipo_controle === "C" ? (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Tipo consumível</p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(consumivelRow?.tipo_consumivel)}</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Descartável</p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">
                  {consumivelRow ? (consumivelRow.descartavel ? "Sim" : "Não") : "-"}
                </p>
              </div>
            </div>
          ) : null}
        </Card>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1fr_1.15fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Saldo por laboratório</h2>
            <span className="text-sm text-[color:var(--color-muted)]">{saldosRows.length} registro(s)</span>
          </div>

          {saldosRows.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                    <th className="px-2 py-2 font-medium">Laboratório</th>
                    <th className="px-2 py-2 font-medium">Quantidade</th>
                  </tr>
                </thead>
                <tbody>
                  {saldosRows.map((row) => (
                    <tr
                      key={`${row.id_estoque}-${row.estoque?.id_lab ?? "no-lab"}`}
                      className="border-b border-[color:var(--color-border)] last:border-b-0"
                    >
                      <td className="px-2 py-3">{row.estoque?.laboratorio?.nome_lab ?? "-"}</td>
                      <td className="px-2 py-3 font-semibold">
                        {formatNumber(Number(row.quantidade_atual ?? 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-sm text-[color:var(--color-muted)]">Nenhum saldo registrado para este item.</p>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Últimas movimentações</h2>
            <span className="text-sm text-[color:var(--color-muted)]">{movimentosRows.length} registro(s)</span>
          </div>

          {movimentosRows.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                    <th className="px-2 py-2 font-medium">Quando</th>
                    <th className="px-2 py-2 font-medium">Lab</th>
                    <th className="px-2 py-2 font-medium">Mov.</th>
                    <th className="px-2 py-2 font-medium">Origem</th>
                    <th className="px-2 py-2 font-medium">Qtd.</th>
                    <th className="px-2 py-2 font-medium">Aula / snapshot</th>
                    <th className="px-2 py-2 font-medium">Técnico</th>
                  </tr>
                </thead>
                <tbody>
                  {movimentosRows.map((mov) => {
                    const tag = movementTag(mov.tipo_movimentacao, mov.direcao_ajuste);
                    const origin = originTag(mov.origem_movimentacao);

                    return (
                      <tr
                        key={mov.id_movimentacao}
                        className="border-b border-[color:var(--color-border)] last:border-b-0"
                      >
                        <td className="px-2 py-3">{formatDateTime(mov.data_movimentacao)}</td>
                        <td className="px-2 py-3">{mov.nome_lab ?? "-"}</td>
                        <td className="px-2 py-3">
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tag.className}`}>
                            {tag.label}
                          </span>
                        </td>
                        <td className="px-2 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${origin.className}`}
                          >
                            {origin.label}
                          </span>
                        </td>
                        <td className="px-2 py-3 font-semibold">
                          {formatNumber(Number(mov.qtd_movimentacao ?? 0))}
                        </td>
                        <td className="px-2 py-3">
                          <div className="space-y-1">
                            <span className="block text-xs text-[color:var(--color-fg)]">
                              {formatAulaLabel(mov)}
                            </span>
                            {mov.aula_data ? (
                              <span className="block text-[11px] text-[color:var(--color-muted)]">
                                {formatDate(mov.aula_data)} {mov.aula_inicio?.slice(0, 5) ?? ""}
                              </span>
                            ) : mov.aula_snapshot?.label ? (
                              <span className="block text-[11px] text-[color:var(--color-muted)]">
                                Histórico preservado após exclusão da aula
                              </span>
                            ) : (
                              <span className="block text-[11px] text-[color:var(--color-muted)]">
                                Sem vínculo
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-2 py-3">{mov.tecnico_nome ?? "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-sm text-[color:var(--color-muted)]">Sem movimentações para este item.</p>
          )}
        </Card>
      </section>
    </div>
  );
}
