import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { CrudPagination } from "@/components/crud/CrudPagination";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { StockMovementForm } from "@/components/estoque/StockMovementForm";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { formatInAppTimeZone, getCurrentMonthKey } from "@/lib/datetime";
import { parseIdTokenFromLookup } from "@/lib/dashboard";
import { getItemLookupLabelById, getLaboratorioLookupLabelById } from "@/lib/lookups";
import {
  getEstoqueDashboardMetrics,
  getMovimentacoesEstoqueRows,
  type MovimentacaoEstoqueRow,
} from "@/lib/estoque-data";
import { getTotalPages, normalizePage } from "@/lib/pagination";

import { registerMovimentacaoEstoque } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  mov_focus?: string;
  mov_q?: string;
  mov_tipo?: string;
  mov_lab?: string;
  mov_item?: string;
  mov_aula?: string;
  mov_inicio?: string;
  mov_fim?: string;
  mov_page?: string;
}>;

interface EstoquePageProps {
  searchParams: SearchParams;
}

type MovementTypeFilter = "all" | "E" | "S" | "A";
type MovementAulaFilter = "all" | "with" | "without";

const subtleBlueButtonClass =
  "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)] shadow-sm hover:border-[color:var(--tone-info-border)] hover:bg-[color:var(--tone-info-bg)] hover:text-[color:var(--tone-info-fg)] hover:brightness-95 hover:shadow-md";

function formatDateTime(value: string) {
  return formatInAppTimeZone(value, {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(value);
}

function movementTag(tipo: "E" | "S" | "A", direcao: string | null) {
  if (tipo === "E") return "Entrada";
  if (tipo === "S") return "Saida";
  return `Ajuste ${direcao ?? ""}`.trim();
}

function parseMovementType(value: string | undefined): MovementTypeFilter {
  return value === "E" || value === "S" || value === "A" ? value : "all";
}

function parseMovementAula(value: string | undefined): MovementAulaFilter {
  return value === "with" || value === "without" ? value : "all";
}

function parseIsoDate(value: string | undefined) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function buildHistoryHref(params: Record<string, string | null | undefined>, page: number) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  if (page > 1) {
    query.set("mov_page", String(page));
  }
  return query.size > 0 ? `/dashboard/estoque?${query.toString()}` : "/dashboard/estoque";
}

function buildAulaReference(row: MovimentacaoEstoqueRow) {
  if (!row.id_aula || !row.aula_data || !row.aula_inicio) {
    return "Sem vinculo";
  }

  return `${new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(new Date(`${row.aula_data}T00:00:00`))} ${row.aula_inicio.slice(0, 5)} - ${row.codigo_turma ?? "Turma"}`;
}

export default async function EstoquePage({ searchParams }: EstoquePageProps) {
  const params = await searchParams;
  const movementFilters = {
    term: (params.mov_q ?? "").trim(),
    tipo: parseMovementType(params.mov_tipo),
    idLab: parseIdTokenFromLookup(params.mov_lab ?? null),
    idItem: parseIdTokenFromLookup(params.mov_item ?? null),
    aula: parseMovementAula(params.mov_aula),
    dataInicio: parseIsoDate(params.mov_inicio),
    dataFim: parseIsoDate(params.mov_fim),
    page: normalizePage(params.mov_page, 1),
  };

  const [metricsResponse, historyResponse, selectedLabLabel, selectedItemLabel] = await Promise.all([
    getEstoqueDashboardMetrics(),
    getMovimentacoesEstoqueRows({
      q: movementFilters.term,
      tipo: movementFilters.tipo,
      idLab: movementFilters.idLab,
      idItem: movementFilters.idItem,
      aula: movementFilters.aula,
      inicio: movementFilters.dataInicio,
      fim: movementFilters.dataFim,
      page: String(movementFilters.page),
    }),
    movementFilters.idLab ? getLaboratorioLookupLabelById(movementFilters.idLab) : Promise.resolve(null),
    movementFilters.idItem ? getItemLookupLabelById(movementFilters.idItem) : Promise.resolve(null),
  ]);

  const totalPages = getTotalPages(historyResponse.totalCount, historyResponse.pageSize);
  const historyParams = {
    mov_q: movementFilters.term || null,
    mov_tipo: movementFilters.tipo !== "all" ? movementFilters.tipo : null,
    mov_lab: params.mov_lab ?? null,
    mov_item: params.mov_item ?? null,
    mov_aula: movementFilters.aula !== "all" ? movementFilters.aula : null,
    mov_inicio: movementFilters.dataInicio,
    mov_fim: movementFilters.dataFim,
    mov_focus: params.mov_focus ?? null,
  };
  const focusMovimentacao = params.mov_focus === "1";
  const selectedMovLabLookup = selectedLabLabel ?? String(params.mov_lab ?? "");
  const selectedMovItemLookup = selectedItemLabel ?? String(params.mov_item ?? "");
  const activeFilterLabels = [
    movementFilters.term ? `Busca: ${movementFilters.term}` : null,
    movementFilters.tipo !== "all" ? `Tipo: ${movementTag(movementFilters.tipo, null)}` : null,
    movementFilters.idLab ? `Laboratorio: ${selectedMovLabLookup}` : null,
    movementFilters.idItem ? `Item: ${selectedMovItemLookup}` : null,
    movementFilters.aula === "with" ? "Com aula vinculada" : null,
    movementFilters.aula === "without" ? "Sem aula vinculada" : null,
    movementFilters.dataInicio ? `De: ${movementFilters.dataInicio}` : null,
    movementFilters.dataFim ? `Ate: ${movementFilters.dataFim}` : null,
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Estoque"
        description="Gestao operacional com formulario rapido e historico paginado."
        createHref="/dashboard/estoque/consulta"
        createLabel="Consultar estoque"
        createIcon="search"
        createVariant="secondary"
        createClassName={subtleBlueButtonClass}
      />
      <FeedbackBanner
        error={params.error ?? metricsResponse.error ?? historyResponse.error ?? undefined}
        message={params.message}
      />

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Central de estoque</h2>
            <p className="mt-1 text-sm text-[color:var(--color-muted)]">
              O overview ficou leve: saldo detalhado agora vive na consulta dedicada.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard/estoque/consulta" className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-fg)] transition hover:border-[color:var(--color-fg)]">
              Abrir consulta
            </Link>
            <Link href="/dashboard/estoque/consulta?saldo=zero&all=1" className="rounded-full border border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--tone-danger-fg)]">
              Saldo zero
            </Link>
          </div>
        </div>
      </Card>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Itens cadastrados" value={String(metricsResponse.metrics.item_count)} hint="Catalogo de materiais" emphasis="info" />
        <MetricCard title="Labs com estoque" value={String(metricsResponse.metrics.labs_count)} hint="Estrutura ativa" emphasis="violet" />
        <MetricCard title="Movimentacoes no mes" value={String(metricsResponse.metrics.movimentacoes_mes)} hint={`Desde ${getCurrentMonthKey()}-01`} emphasis="warning" />
        <MetricCard title="Saldo total" value={formatNumber(Number(metricsResponse.metrics.saldo_total))} hint="Soma das quantidades" emphasis="success" />
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Cadastros por categoria</h2>
          <p className="mt-2 text-sm text-[color:var(--color-muted)]">
            Cada tipo possui pagina isolada para reduzir erros no cadastro.
          </p>
          <div className="mt-4 space-y-2">
            <Link href="/dashboard/estoque/adicionar/equipamento" className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-sm text-[color:var(--tone-info-fg)]">
              <Icons.box className="h-4 w-4" aria-hidden="true" />
              Adicionar equipamento
            </Link>
            <Link href="/dashboard/estoque/adicionar/reagente" className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] px-3 py-2 text-sm text-[color:var(--tone-warning-fg)]">
              <Icons.flask className="h-4 w-4" aria-hidden="true" />
              Adicionar reagente
            </Link>
            <Link href="/dashboard/estoque/adicionar/consumivel" className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] px-3 py-2 text-sm text-[color:var(--tone-success-fg)]">
              <Icons.check className="h-4 w-4" aria-hidden="true" />
              Adicionar consumivel
            </Link>
          </div>
          <div className="mt-4 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] p-4 text-sm text-[color:var(--color-muted)]">
            Para navegar por saldos por laboratorio, use a tela de consulta. Isso evita carregar tabelas grandes no overview.
          </div>
        </Card>

        <Card id="movimentacao" className={focusMovimentacao ? "border-[color:var(--color-accent)]/50 p-5 ring-2 ring-[color:var(--color-accent)]/20 sm:p-6" : "p-5 sm:p-6"}>
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Registrar movimentacao</h2>
          <div className="mt-4 grid gap-2 text-xs sm:grid-cols-3">
            <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] px-3 py-2 text-[color:var(--tone-success-fg)]">Entrada: soma no saldo.</div>
            <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] px-3 py-2 text-[color:var(--tone-danger-fg)]">Saida: reduz o saldo.</div>
            <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] px-3 py-2 text-[color:var(--tone-warning-fg)]">Ajuste: exige direcao + ou -.</div>
          </div>
          <div className="mt-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-xs text-[color:var(--tone-info-fg)]">
            O formulario usa lookups remotos para laboratorios, itens e aulas, sem carregar catalogos inteiros no inicio.
          </div>
          <StockMovementForm action={registerMovimentacaoEstoque} buttonClassName={subtleBlueButtonClass} />
        </Card>
      </section>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Filtros de movimentacao</h2>
            <p className="mt-1 text-sm text-[color:var(--color-muted)]">
              Filtre por tipo, laboratorio, item, vinculo com aula e periodo.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-1 text-xs font-semibold text-[color:var(--color-muted)]">
              {historyResponse.totalCount} registro(s)
            </span>
            <Link href="/dashboard/estoque" className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)] transition hover:border-[color:var(--color-fg)] hover:text-[color:var(--color-fg)]">
              Limpar filtros
            </Link>
          </div>
        </div>

        <form action="/dashboard/estoque" method="get" className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Buscar</label>
            <Input name="mov_q" defaultValue={movementFilters.term} placeholder="Item, laboratorio, turma ou tecnico" className="h-11 min-w-0" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Tipo</label>
            <select name="mov_tipo" defaultValue={movementFilters.tipo} className="h-11 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]">
              <option value="all">Todos os tipos</option>
              <option value="E">Entrada</option>
              <option value="S">Saida</option>
              <option value="A">Ajuste</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Laboratorio</label>
            <FkAutocomplete name="mov_lab_search" hiddenInputName="mov_lab" selectedId={movementFilters.idLab} selectedLabel={selectedMovLabLookup} placeholder="Digite o laboratorio (nome ou #ID)" lookupEndpoint="/api/lookups/laboratorios" minQueryLength={1} className="h-11 min-w-0" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Item</label>
            <FkAutocomplete name="mov_item_search" hiddenInputName="mov_item" selectedId={movementFilters.idItem} selectedLabel={selectedMovItemLookup} placeholder="Digite o item (nome ou #ID)" lookupEndpoint="/api/lookups/itens" lookupParams={movementFilters.idLab ? { lab_id: movementFilters.idLab } : undefined} minQueryLength={1} className="h-11 min-w-0" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Aula</label>
            <select name="mov_aula" defaultValue={movementFilters.aula} className="h-11 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]">
              <option value="all">Com e sem aula</option>
              <option value="with">Somente com aula</option>
              <option value="without">Somente sem aula</option>
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">Periodo</label>
            <div className="grid grid-cols-2 gap-2">
              <Input name="mov_inicio" type="date" defaultValue={movementFilters.dataInicio ?? ""} className="h-11 min-w-0" />
              <Input name="mov_fim" type="date" defaultValue={movementFilters.dataFim ?? ""} className="h-11 min-w-0" />
            </div>
          </div>
          <div className="flex items-end md:col-span-2 xl:col-span-3 xl:justify-end">
            <Button type="submit" variant="secondary" className={"w-full md:w-auto md:min-w-[160px] " + subtleBlueButtonClass}>
              <Icons.filter aria-hidden="true" className="h-5 w-5" />
              Aplicar filtros
            </Button>
          </div>
        </form>

        {activeFilterLabels.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-[color:var(--color-border)] pt-3">
            {activeFilterLabels.map((label) => (
              <span key={label} className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-2 py-0.5 text-[11px] text-[color:var(--color-muted)]">
                {label}
              </span>
            ))}
          </div>
        ) : null}
      </Card>

      <Card className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Ultimas movimentacoes
          </h2>
          <span className="text-sm text-[color:var(--color-muted)]">
            Mostrando {historyResponse.rows.length} de {historyResponse.totalCount}
          </span>
        </div>

        {historyResponse.rows.length > 0 ? (
          <>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                    <th className="px-2 py-2 font-medium">Quando</th>
                    <th className="px-2 py-2 font-medium">Laboratorio</th>
                    <th className="px-2 py-2 font-medium">Item</th>
                    <th className="px-2 py-2 font-medium">Mov.</th>
                    <th className="px-2 py-2 font-medium">Qtd.</th>
                    <th className="px-2 py-2 font-medium">Aula</th>
                    <th className="px-2 py-2 font-medium">Responsavel</th>
                  </tr>
                </thead>
                <tbody>
                  {historyResponse.rows.map((mov) => (
                    <tr key={mov.id_movimentacao} className="border-b border-[color:var(--color-border)] last:border-b-0">
                      <td className="px-2 py-3">{formatDateTime(mov.data_movimentacao)}</td>
                      <td className="px-2 py-3">{mov.nome_lab ?? "-"}</td>
                      <td className="px-2 py-3">
                        {mov.nome_item}
                        <span className="ml-2 text-xs text-[color:var(--color-muted)]">
                          ({mov.unidade_medida})
                        </span>
                      </td>
                      <td className="px-2 py-3">{movementTag(mov.tipo_movimentacao, mov.direcao_ajuste)}</td>
                      <td className="px-2 py-3 font-semibold">{formatNumber(Number(mov.qtd_movimentacao ?? 0))}</td>
                      <td className="px-2 py-3">{buildAulaReference(mov)}</td>
                      <td className="px-2 py-3">{mov.tecnico_nome ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <CrudPagination
              currentPage={movementFilters.page}
              totalPages={totalPages}
              previousHref={buildHistoryHref(historyParams, movementFilters.page - 1)}
              nextHref={buildHistoryHref(historyParams, movementFilters.page + 1)}
            />
          </>
        ) : (
          <p className="mt-4 text-sm text-[color:var(--color-muted)]">
            Nenhuma movimentacao encontrada para os filtros atuais.
          </p>
        )}
      </Card>
    </div>
  );
}
