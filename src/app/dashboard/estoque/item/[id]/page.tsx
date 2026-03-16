import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { BackLink } from "@/components/crud/BackLink";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { requireTecnico } from "@/lib/auth";
import { parseRouteId } from "@/lib/dashboard";
import { buildStockHref, parseStockLabValue, type StockLabOption } from "@/lib/estoque";
import {
  formatDate,
  formatDateTime,
  formatNumber,
  itemTypeTag,
  movementTag,
  originTag,
  resolveAulaLabel,
  type MovementRow,
} from "@/lib/estoque-module";
import { env } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { runSupabaseRpc } from "@/lib/supabase/rpc";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{
  lab?: string;
  from?: string;
  error?: string;
  message?: string;
}>;

interface EstoqueItemDetailPageProps {
  params: Params;
  searchParams: SearchParams;
}

type TipoControle = "A" | "B" | "C";

interface ItemBase {
  id_item: number;
  id_tec_criador: number;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: TipoControle;
  criador: { nome_tec: string | null } | null;
}

interface EquipamentoRow {
  data_compra: string | null;
  fabricante: string | null;
  modelo: string | null;
  num_patrimonio: string | null;
  status: string | null;
}

interface ReagenteRow {
  cas: string | null;
  data_validade: string | null;
  forma_fisica: string | null;
  ncm: string | null;
  risco: string | null;
}

interface ConsumivelRow {
  descartavel: boolean;
  tipo_consumivel: string | null;
}

interface SaldoRow {
  quantidade_atual: number | string;
  estoque: {
    id_lab: number;
    laboratorio: { nome_lab: string } | null;
  } | null;
}

interface AulaItemRow {
  id_aula: number;
  qtd_planejada: number | string;
  qtd_usada: number | string;
}

function asText(value: string | null | undefined) {
  return value?.trim() ? value : "-";
}

function resolveBackHref(value: string | undefined, labId: number | null) {
  if (value && value.startsWith("/dashboard/estoque")) {
    return value;
  }

  return buildStockHref({ tab: "balances", lab: labId });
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
  const requestedLab = parseStockLabValue(resolvedSearch.lab);
  const supabase = await createSupabaseServerClient();

  const [
    labsResult,
    itemResult,
    equipamentoResult,
    reagenteResult,
    consumivelResult,
    saldosResult,
  ] = await Promise.all([
    supabase.from("laboratorio").select("id_lab, nome_lab, local_lab").order("nome_lab"),
    supabase
      .from("item_estoque")
      .select("id_item, id_tec_criador, nome_item, unidade_medida, tipo_controle, criador:id_tec_criador(nome_tec)")
      .eq("id_item", idItem)
      .maybeSingle(),
    supabase
      .from("equipamento")
      .select("data_compra, fabricante, modelo, num_patrimonio, status")
      .eq("id_item", idItem)
      .maybeSingle(),
    supabase
      .from("reagente")
      .select("cas, data_validade, forma_fisica, ncm, risco")
      .eq("id_item", idItem)
      .maybeSingle(),
    supabase
      .from("consumivel")
      .select("descartavel, tipo_consumivel")
      .eq("id_item", idItem)
      .maybeSingle(),
    supabase
      .from("estoque_item")
      .select("quantidade_atual, estoque:id_estoque(id_lab, laboratorio:id_lab(nome_lab))")
      .eq("id_item", idItem),
  ]);

  const { data: item, error: itemError } = itemResult;
  if (itemError || !item) {
    notFound();
  }

  const labs = (labsResult.data ?? []) as StockLabOption[];
  const labsError = labsResult.error;
  const saldos = (saldosResult.data ?? []) as SaldoRow[];
  const fallbackLabId =
    saldos.find((row) => row.estoque?.id_lab)?.estoque?.id_lab ??
    labs[0]?.id_lab ??
    null;

  if (requestedLab !== null && requestedLab !== "all" && !labs.some((lab) => lab.id_lab === requestedLab)) {
    if (fallbackLabId) {
      redirect(
        `/dashboard/estoque/item/${idItem}?lab=${fallbackLabId}${resolvedSearch.from ? `&from=${encodeURIComponent(resolvedSearch.from)}` : ""}`,
      );
    }
  }

  if (requestedLab === null || requestedLab === "all") {
    if (fallbackLabId) {
      redirect(
        `/dashboard/estoque/item/${idItem}?lab=${fallbackLabId}${resolvedSearch.from ? `&from=${encodeURIComponent(resolvedSearch.from)}` : ""}`,
      );
    }
  }

  const selectedLabId = typeof requestedLab === "number" ? requestedLab : fallbackLabId;
  const selectedLab = labs.find((lab) => lab.id_lab === selectedLabId) ?? null;
  const backHref = resolveBackHref(resolvedSearch.from, selectedLabId);

  const [aulasResult, movimentacoesResult] = selectedLabId
    ? await Promise.all([
        supabase
          .from("aula_item")
          .select("id_aula, qtd_planejada, qtd_usada, aula!inner(id_lab)")
          .eq("id_item", idItem)
          .eq("aula.id_lab", selectedLabId),
        runSupabaseRpc<MovementRow>(supabase, "list_movimentacoes_estoque", {
          p_item_id: idItem,
          p_lab_id: selectedLabId,
          p_page: 1,
          p_page_size: 30,
        }),
      ])
    : [{ data: [] as AulaItemRow[] }, { data: [] as MovementRow[], error: null }];

  const itemBase = item as ItemBase;
  const itemTag = itemTypeTag(itemBase.tipo_controle);
  const saldoAtual =
    saldos.find((row) => row.estoque?.id_lab === selectedLabId)?.quantidade_atual ?? 0;
  const aulaRows = ((aulasResult.data ?? []) as Array<AulaItemRow & { aula?: { id_lab: number } }>).map(
    ({ id_aula, qtd_planejada, qtd_usada }) => ({
      id_aula,
      qtd_planejada,
      qtd_usada,
    }),
  );
  const movimentos = movimentacoesResult.data;
  const entradasCount = movimentos.filter((row) => row.tipo_movimentacao === "E").length;
  const saidasCount = movimentos.filter((row) => row.tipo_movimentacao === "S").length;
  const ajustesCount = movimentos.filter((row) => row.tipo_movimentacao === "A").length;
  const aulasVinculadasCount = new Set(aulaRows.map((row) => row.id_aula)).size;
  const totalPlanejado = aulaRows.reduce(
    (acc, row) => acc + Number(row.qtd_planejada ?? 0),
    0,
  );
  const totalUsado = aulaRows.reduce((acc, row) => acc + Number(row.qtd_usada ?? 0), 0);

  let criadorNome = asText(itemBase.criador?.nome_tec);
  let equipamentoRow = equipamentoResult.data as EquipamentoRow | null;
  let reagenteRow = reagenteResult.data as ReagenteRow | null;
  let consumivelRow = consumivelResult.data as ConsumivelRow | null;

  if (env.SUPABASE_SERVICE_ROLE_KEY) {
    const admin = createSupabaseAdminClient();
    if (criadorNome === "-") {
      const { data } = await admin
        .from("tecnico")
        .select("nome_tec")
        .eq("id_tec", itemBase.id_tec_criador)
        .maybeSingle();
      criadorNome = asText(data?.nome_tec);
    }

    if (itemBase.tipo_controle === "A" && !equipamentoRow) {
      const { data } = await admin
        .from("equipamento")
        .select("data_compra, fabricante, modelo, num_patrimonio, status")
        .eq("id_item", idItem)
        .maybeSingle();
      equipamentoRow = (data ?? null) as EquipamentoRow | null;
    }

    if (itemBase.tipo_controle === "B" && !reagenteRow) {
      const { data } = await admin
        .from("reagente")
        .select("cas, data_validade, forma_fisica, ncm, risco")
        .eq("id_item", idItem)
        .maybeSingle();
      reagenteRow = (data ?? null) as ReagenteRow | null;
    }

    if (itemBase.tipo_controle === "C" && !consumivelRow) {
      const { data } = await admin
        .from("consumivel")
        .select("descartavel, tipo_consumivel")
        .eq("id_item", idItem)
        .maybeSingle();
      consumivelRow = (data ?? null) as ConsumivelRow | null;
    }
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
              <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-semibold ${itemTag.className}`}>
                {itemTag.label}
              </span>
            </div>
            <p className="text-sm text-[color:var(--color-muted)]">
              Unidade: {itemBase.unidade_medida} · Criador: {criadorNome}
            </p>
          </div>

          <Link
            href={buildStockHref({ tab: "balances", lab: selectedLabId })}
            className="inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-fg)] transition hover:border-[color:var(--color-fg)]"
          >
            <Icons.search aria-hidden="true" className="h-4 w-4" />
            Voltar à consulta
          </Link>
        </div>
      </div>

      <FeedbackBanner
        error={resolvedSearch.error ?? movimentacoesResult.error ?? labsError?.message ?? undefined}
        message={resolvedSearch.message}
      />

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          {labs.map((lab) => {
            const active = lab.id_lab === selectedLabId;
            return (
              <Link
                key={lab.id_lab}
                href={`/dashboard/estoque/item/${idItem}?lab=${lab.id_lab}&from=${encodeURIComponent(backHref)}`}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? "border-[color:var(--color-accent)] bg-[color:var(--color-accent)]/10 text-[color:var(--color-accent)]"
                    : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)] hover:bg-[color:var(--color-surface-muted)]"
                }`}
              >
                {lab.nome_lab}
              </Link>
            );
          })}
        </div>
        <p className="mt-3 text-sm text-[color:var(--color-muted)]">
          Detalhe isolado para o laboratório{" "}
          <strong className="text-[color:var(--color-fg)]">
            {selectedLab?.nome_lab ?? "não definido"}
          </strong>
          . Saldos, aulas e movimentações exibidos abaixo pertencem apenas a esse contexto.
        </p>
      </Card>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Saldo no laboratório</p>
          <p className="mt-2 text-xl font-semibold text-[color:var(--color-fg)]">{formatNumber(Number(saldoAtual ?? 0))}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Aulas vinculadas</p>
          <p className="mt-2 text-xl font-semibold text-[color:var(--color-fg)]">{aulasVinculadasCount}</p>
          <p className="mt-1 text-xs text-[color:var(--color-muted)]">Planejado: {formatNumber(totalPlanejado)} · Usado: {formatNumber(totalUsado)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Entradas / Saídas</p>
          <p className="mt-2 text-xl font-semibold text-[color:var(--color-fg)]">{entradasCount} / {saidasCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Ajustes</p>
          <p className="mt-2 text-xl font-semibold text-[color:var(--color-fg)]">{ajustesCount}</p>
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
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {itemBase.tipo_controle === "A" ? (
              <>
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 sm:col-span-2"><p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Número patrimônio</p><p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(equipamentoRow?.num_patrimonio)}</p></div>
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3"><p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Modelo</p><p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(equipamentoRow?.modelo)}</p></div>
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3"><p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Fabricante</p><p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(equipamentoRow?.fabricante)}</p></div>
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3"><p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Status</p><p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(equipamentoRow?.status)}</p></div>
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3"><p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Data compra</p><p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{equipamentoRow?.data_compra ? formatDate(equipamentoRow.data_compra) : "-"}</p></div>
              </>
            ) : null}
            {itemBase.tipo_controle === "B" ? (
              <>
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3"><p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Forma física</p><p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{formatPhysicalState(reagenteRow?.forma_fisica)}</p></div>
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3"><p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Risco</p><p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(reagenteRow?.risco)}</p></div>
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3"><p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Validade</p><p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{reagenteRow?.data_validade ? formatDate(reagenteRow.data_validade) : "-"}</p></div>
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3"><p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">NCM</p><p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(reagenteRow?.ncm)}</p></div>
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 sm:col-span-2"><p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">CAS</p><p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(reagenteRow?.cas)}</p></div>
              </>
            ) : null}
            {itemBase.tipo_controle === "C" ? (
              <>
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3"><p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Tipo consumível</p><p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{asText(consumivelRow?.tipo_consumivel)}</p></div>
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3"><p className="text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">Descartável</p><p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">{consumivelRow ? (consumivelRow.descartavel ? "Sim" : "Não") : "-"}</p></div>
              </>
            ) : null}
          </div>
        </Card>
      </section>

      <Card className="p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Histórico no laboratório ativo</h2>
          <span className="text-sm text-[color:var(--color-muted)]">{movimentos.length} registro(s)</span>
        </div>

        {movimentos.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                  <th className="px-2 py-2 font-medium">Quando</th>
                  <th className="px-2 py-2 font-medium">Mov.</th>
                  <th className="px-2 py-2 font-medium">Origem</th>
                  <th className="px-2 py-2 font-medium">Qtd.</th>
                  <th className="px-2 py-2 font-medium">Aula</th>
                  <th className="px-2 py-2 font-medium">Técnico</th>
                </tr>
              </thead>
              <tbody>
                {movimentos.map((mov) => {
                  const tag = movementTag(mov.tipo_movimentacao, mov.direcao_ajuste);
                  const origem = originTag(mov.origem_movimentacao);
                  return (
                    <tr key={mov.id_movimentacao} className="border-b border-[color:var(--color-border)] last:border-b-0">
                      <td className="px-2 py-3">{formatDateTime(mov.data_movimentacao)}</td>
                      <td className="px-2 py-3"><span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tag.className}`}>{tag.label}</span></td>
                      <td className="px-2 py-3"><span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${origem.className}`}>{origem.label}</span></td>
                      <td className="px-2 py-3 font-semibold">{formatNumber(Number(mov.qtd_movimentacao ?? 0))}</td>
                      <td className="px-2 py-3">
                        <div className="space-y-1">
                          <span className="block text-xs text-[color:var(--color-fg)]">{resolveAulaLabel(mov)}</span>
                          {mov.aula_data ? (
                            <span className="block text-[11px] text-[color:var(--color-muted)]">
                              {formatDate(mov.aula_data)} {mov.aula_inicio?.slice(0, 5) ?? ""}
                            </span>
                          ) : null}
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
          <p className="mt-4 text-sm text-[color:var(--color-muted)]">Sem movimentações para este item no laboratório selecionado.</p>
        )}
      </Card>
    </div>
  );
}
