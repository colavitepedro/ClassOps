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

interface AulaMov {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  turma: {
    id_turma: number;
    codigo_turma: string | null;
    ano: number | null;
    semestre_letivo: number | null;
    turno: string | null;
    disciplina: { nome: string | null } | null;
  } | null;
}

interface MovimentacaoRow {
  id_movimentacao: number;
  data_movimentacao: string;
  tipo_movimentacao: TipoMovimentacao;
  direcao_ajuste: string | null;
  qtd_movimentacao: number | string;
  observacao: string | null;
  tecnico: { nome_tec: string } | null;
  aula: AulaMov | null;
  estoque_item: {
    estoque: {
      id_lab: number;
      laboratorio: { nome_lab: string } | null;
    } | null;
  } | null;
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
    label: "Consumivel",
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
      label: "Saida",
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

function formatAulaLabel(aula: AulaMov | null) {
  if (!aula?.turma) {
    return "Sem vinculo";
  }

  return buildTurmaBaseLabel(aula.turma);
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
    return "Liquido";
  }

  if (normalized.includes("solid")) {
    return "Solido";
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
    { data: item, error: itemError },
    { data: equipamento },
    { data: reagente },
    { data: consumivel },
    { data: saldos },
    { data: itensAula },
    { data: movimentacoes },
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
    supabase
      .from("movimentacao_estoque")
      .select(
        "id_movimentacao, data_movimentacao, tipo_movimentacao, direcao_ajuste, qtd_movimentacao, observacao, tecnico:id_tec(nome_tec), aula:id_aula(id_aula,data_aula,inicio_aula,turma:id_turma(id_turma,codigo_turma,ano,semestre_letivo,turno,disciplina:id_disciplina(nome))), estoque_item:fk_mov_estoque_item(estoque:id_estoque(id_lab,laboratorio:id_lab(nome_lab)))",
      )
      .eq("id_item", idItem)
      .order("data_movimentacao", { ascending: false })
      .limit(40),
  ]);

  if (itemError || !item) {
    notFound();
  }

  const itemBase = item as ItemBase;
  const itemTag = itemTypeTag(itemBase.tipo_controle);
  const saldosRows = (saldos ?? []) as SaldoRow[];
  const aulaItemRows = (itensAula ?? []) as AulaItemRow[];
  const movimentosRows = (movimentacoes ?? []) as MovimentacaoRow[];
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
    criadorNome = `Tecnico #${itemBase.id_tec_criador}`;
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

      <FeedbackBanner error={resolvedSearch.error} message={resolvedSearch.message} />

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
            Entradas / Saidas
          </p>
          <p className="mt-2 text-xl font-semibold text-[color:var(--color-fg)]">
            {entradasCount} / {saidasCount}
          </p>
          <p className="mt-1 text-xs text-[color:var(--color-muted)]">Ultimas movimentacoes</p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
            Ajustes
          </p>
          <p className="mt-2 text-xl font-semibold text-[color:var(--color-fg)]">{ajustesCount}</p>
          <p className="mt-1 text-xs text-[color:var(--color-muted)]">Registros de correcao de saldo</p>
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
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Dados especificos do tipo</h2>
          {itemBase.tipo_controle === "A" ? (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 sm:col-span-2">
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Numero patrimonio</p>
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
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Forma fisica</p>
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
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Tipo consumivel</p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(consumivelRow?.tipo_consumivel)}</p>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3">
                <p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Descartavel</p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">
                  {consumivelRow ? (consumivelRow.descartavel ? "Sim" : "Nao") : "-"}
                </p>
              </div>
            </div>
          ) : null}
        </Card>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1fr_1.15fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Saldo por laboratorio</h2>
            <span className="text-sm text-[color:var(--color-muted)]">{saldosRows.length} registro(s)</span>
          </div>

          {saldosRows.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                    <th className="px-2 py-2 font-medium">Laboratorio</th>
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
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Ultimas movimentacoes</h2>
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
                    <th className="px-2 py-2 font-medium">Qtd.</th>
                    <th className="px-2 py-2 font-medium">Aula</th>
                    <th className="px-2 py-2 font-medium">Tecnico</th>
                  </tr>
                </thead>
                <tbody>
                  {movimentosRows.map((mov) => {
                    const tag = movementTag(mov.tipo_movimentacao, mov.direcao_ajuste);

                    return (
                      <tr
                        key={mov.id_movimentacao}
                        className="border-b border-[color:var(--color-border)] last:border-b-0"
                      >
                        <td className="px-2 py-3">{formatDateTime(mov.data_movimentacao)}</td>
                        <td className="px-2 py-3">{mov.estoque_item?.estoque?.laboratorio?.nome_lab ?? "-"}</td>
                        <td className="px-2 py-3">
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tag.className}`}>
                            {tag.label}
                          </span>
                        </td>
                        <td className="px-2 py-3 font-semibold">
                          {formatNumber(Number(mov.qtd_movimentacao ?? 0))}
                        </td>
                        <td className="px-2 py-3">
                          {mov.aula ? (
                            <span className="text-xs text-[color:var(--color-fg)]">
                              {formatAulaLabel(mov.aula)}
                            </span>
                          ) : (
                            <span className="text-xs text-[color:var(--color-muted)]">Sem vinculo</span>
                          )}
                        </td>
                        <td className="px-2 py-3">{mov.tecnico?.nome_tec ?? "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-sm text-[color:var(--color-muted)]">Sem movimentacoes para este item.</p>
          )}
        </Card>
      </section>
    </div>
  );
}
