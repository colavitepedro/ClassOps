import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { parseIdTokenFromLookup } from "@/lib/dashboard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  buildTurmaBaseLabel,
  buildTurmaLabelMap,
  type TurmaLabelInput,
} from "@/lib/turma-label";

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
}>;

interface EstoquePageProps {
  searchParams: SearchParams;
}

interface MovementRow {
  id_movimentacao: number;
  data_movimentacao: string;
  tipo_movimentacao: "E" | "S" | "A";
  direcao_ajuste: string | null;
  qtd_movimentacao: number | string;
  observacao: string | null;
  tecnico: { nome_tec: string } | null;
  aula: {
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
  } | null;
  estoque_item: {
    estoque: {
      id_lab: number;
      laboratorio: { nome_lab: string } | null;
    } | null;
    item: {
      id_item: number;
      nome_item: string;
      unidade_medida: string;
      tipo_controle: "A" | "B" | "C";
    } | null;
  } | null;
}

type MovementTypeFilter = "all" | "E" | "S" | "A";
type MovementAulaFilter = "all" | "with" | "without";

const subtleBlueButtonClass =
  "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)] shadow-sm hover:border-[color:var(--tone-info-border)] hover:bg-[color:var(--tone-info-bg)] hover:text-[color:var(--tone-info-fg)] hover:brightness-95 hover:shadow-md";

function monthStartIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

interface AulaLookupRow {
  id_aula: number;
  data_aula: string;
  inicio_aula: string;
  fim_aula: string;
  turma: {
    id_turma: number;
    codigo_turma: string | null;
    ano: number | null;
    semestre_letivo: number | null;
    turno: string | null;
    disciplina: { nome: string | null } | null;
    turma_professor?: Array<{ professor?: { nome: string | null } | null }> | null;
  } | null;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
  }).format(new Date(`${value}T00:00:00`));
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(value);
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

function itemTypeTag(tipo: "A" | "B" | "C") {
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

function parseMovementType(value: string | undefined): MovementTypeFilter {
  if (value === "E" || value === "S" || value === "A") {
    return value;
  }
  return "all";
}

function parseMovementAula(value: string | undefined): MovementAulaFilter {
  if (value === "with" || value === "without") {
    return value;
  }
  return "all";
}

function parseOptionalPositiveInt(value: string | undefined) {
  return parseIdTokenFromLookup(value ?? null);
}

function parseIsoDate(value: string | undefined) {
  if (!value) {
    return null;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  return value;
}

function movementSearchText(row: MovementRow) {
  const text = [
    row.estoque_item?.item?.nome_item,
    row.estoque_item?.estoque?.laboratorio?.nome_lab,
    row.tecnico?.nome_tec,
    row.aula?.turma?.codigo_turma,
    row.aula?.turma?.disciplina?.nome,
    row.observacao,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return text;
}

function formatAulaIdentificacao(aula: MovementRow["aula"]) {
  if (!aula?.turma) {
    return "Turma";
  }

  return buildTurmaBaseLabel({
    codigo_turma: aula.turma.codigo_turma,
    ano: aula.turma.ano,
    semestre_letivo: aula.turma.semestre_letivo,
    turno: aula.turma.turno,
    disciplina: aula.turma.disciplina,
  });
}

export default async function EstoquePage({ searchParams }: EstoquePageProps) {
  await requireTecnico();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const monthStart = monthStartIso();

  const movementFilters = {
    term: (params.mov_q ?? "").trim(),
    tipo: parseMovementType(params.mov_tipo),
    idLab: parseOptionalPositiveInt(params.mov_lab),
    idItem: parseOptionalPositiveInt(params.mov_item),
    aula: parseMovementAula(params.mov_aula),
    dataInicio: parseIsoDate(params.mov_inicio),
    dataFim: parseIsoDate(params.mov_fim),
  };

  const [
    { data: laboratorios },
    { data: itens },
    { data: aulas },
    { data: saldos },
    { data: estoques },
    itemCount,
    labsComEstoqueCount,
    movimentacoesMesCount,
  ] = await Promise.all([
    supabase.from("laboratorio").select("id_lab, nome_lab").order("nome_lab"),
    supabase
      .from("item_estoque")
      .select("id_item, nome_item, unidade_medida, tipo_controle")
      .order("nome_item"),
    supabase
      .from("aula")
      .select(
        "id_aula, data_aula, inicio_aula, fim_aula, turma:id_turma(id_turma,codigo_turma,ano,semestre_letivo,turno,disciplina:id_disciplina(nome),turma_professor(professor:id_prof(nome)))",
      )
      .order("data_aula", { ascending: false })
      .limit(50),
    supabase
      .from("estoque_item")
      .select(
        "id_estoque, id_item, quantidade_atual, estoque:id_estoque(id_lab, laboratorio:id_lab(nome_lab)), item:id_item(nome_item, unidade_medida, tipo_controle)",
      )
      .order("id_estoque", { ascending: false }),
    supabase.from("estoque").select("id_estoque, id_lab"),
    supabase.from("item_estoque").select("id_item", { head: true, count: "exact" }),
    supabase.from("estoque").select("id_estoque", { head: true, count: "exact" }),
    supabase
      .from("movimentacao_estoque")
      .select("id_movimentacao", { head: true, count: "exact" })
      .gte("data_movimentacao", `${monthStart}T00:00:00`),
  ]);

  const saldoTotal = (saldos ?? []).reduce(
    (acc, row) => acc + Number(row.quantidade_atual ?? 0),
    0,
  );
  const aulasLookup = (aulas ?? []) as AulaLookupRow[];
  const aulaTurmas = aulasLookup
    .map((aula) => aula.turma)
    .filter(Boolean) as NonNullable<AulaLookupRow["turma"]>[];
  const aulaTurmaLabelMap = buildTurmaLabelMap(aulaTurmas as TurmaLabelInput[]);

  function formatAulaAgendaLabel(aula: AulaLookupRow) {
    const dia = formatDate(aula.data_aula);
    const hora = aula.inicio_aula.slice(0, 5);

    if (!aula.turma) {
      return `${dia} ${hora} | Turma`;
    }

    const turmaLabel =
      aulaTurmaLabelMap.get(aula.turma.id_turma) ??
      buildTurmaBaseLabel(aula.turma);
    return `${dia} ${hora} | ${turmaLabel}`;
  }

  const aulaLookupOptions = aulasLookup.map(
    (aula) => `${formatAulaAgendaLabel(aula)} | #${aula.id_aula}`,
  );

  const itensMovimentaveis = (itens ?? []).filter(
    (item) => item.tipo_controle !== "A",
  );

  const estoqueByLab = new Map((estoques ?? []).map((row) => [row.id_lab, row.id_estoque]));
  const selectedEstoque = movementFilters.idLab
    ? (estoqueByLab.get(movementFilters.idLab) ?? null)
    : null;

  let movimentacoesRaw: MovementRow[] = [];

  if (!movementFilters.idLab || selectedEstoque) {
    let movementRequest = supabase
      .from("movimentacao_estoque")
      .select(
        "id_movimentacao, data_movimentacao, tipo_movimentacao, direcao_ajuste, qtd_movimentacao, observacao, tecnico:id_tec(nome_tec), aula:id_aula(data_aula,inicio_aula,turma:id_turma(id_turma,codigo_turma,ano,semestre_letivo,turno,disciplina:id_disciplina(nome))), estoque_item:fk_mov_estoque_item(estoque:id_estoque(id_lab,laboratorio:id_lab(nome_lab)), item:id_item(id_item,nome_item,unidade_medida,tipo_controle))",
      )
      .order("data_movimentacao", { ascending: false })
      .limit(250);

    if (selectedEstoque) {
      movementRequest = movementRequest.eq("id_estoque", selectedEstoque);
    }

    if (movementFilters.tipo !== "all") {
      movementRequest = movementRequest.eq("tipo_movimentacao", movementFilters.tipo);
    }

    if (movementFilters.idItem) {
      movementRequest = movementRequest.eq("id_item", movementFilters.idItem);
    }

    if (movementFilters.aula === "with") {
      movementRequest = movementRequest.not("id_aula", "is", null);
    } else if (movementFilters.aula === "without") {
      movementRequest = movementRequest.is("id_aula", null);
    }

    if (movementFilters.dataInicio) {
      movementRequest = movementRequest.gte(
        "data_movimentacao",
        `${movementFilters.dataInicio}T00:00:00`,
      );
    }

    if (movementFilters.dataFim) {
      movementRequest = movementRequest.lte(
        "data_movimentacao",
        `${movementFilters.dataFim}T23:59:59.999`,
      );
    }

    const { data: movementData } = await movementRequest;
    movimentacoesRaw = (movementData ?? []) as MovementRow[];
  }

  const termLower = movementFilters.term.toLowerCase();
  const movimentacoes = termLower
    ? movimentacoesRaw.filter((row) => movementSearchText(row).includes(termLower))
    : movimentacoesRaw;

  const activeFilterLabels: string[] = [];
  if (movementFilters.term) {
    activeFilterLabels.push(`Busca: ${movementFilters.term}`);
  }
  if (movementFilters.tipo !== "all") {
    activeFilterLabels.push(
      `Tipo: ${movementTag(movementFilters.tipo, null).label}`,
    );
  }
  if (movementFilters.idLab) {
    const labName = laboratorios?.find((lab) => lab.id_lab === movementFilters.idLab)?.nome_lab;
    activeFilterLabels.push(`Laboratório: ${labName ?? movementFilters.idLab}`);
  }
  if (movementFilters.idItem) {
    const itemName = itens?.find((item) => item.id_item === movementFilters.idItem)?.nome_item;
    activeFilterLabels.push(`Item: ${itemName ?? movementFilters.idItem}`);
  }
  if (movementFilters.aula === "with") {
    activeFilterLabels.push("Com aula vinculada");
  }
  if (movementFilters.aula === "without") {
    activeFilterLabels.push("Sem aula vinculada");
  }
  if (movementFilters.dataInicio) {
    activeFilterLabels.push(`De: ${movementFilters.dataInicio}`);
  }
  if (movementFilters.dataFim) {
    activeFilterLabels.push(`Até: ${movementFilters.dataFim}`);
  }

  const selectedMovLabLookup = movementFilters.idLab
    ? (() => {
        const lab = laboratorios?.find((item) => item.id_lab === movementFilters.idLab);
        return lab ? `${lab.nome_lab} | #${lab.id_lab}` : "";
      })()
    : "";
  const selectedMovItemLookup = movementFilters.idItem
    ? (() => {
        const item = itens?.find((entry) => entry.id_item === movementFilters.idItem);
        return item
          ? `${item.nome_item} (${item.unidade_medida}) [${item.tipo_controle}] | #${item.id_item}`
          : "";
      })()
    : "";

  const hasFilters = activeFilterLabels.length > 0;
  const focusMovimentacao = params.mov_focus === "1";

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Estoque"
        description="Gestão operacional com fluxos separados por categoria e histórico completo de movimentações."
        createHref="/dashboard/estoque/consulta"
        createLabel="Consultar estoque"
        createIcon="search"
        createVariant="secondary"
        createClassName={subtleBlueButtonClass}
      />
      <FeedbackBanner error={params.error} message={params.message} />

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Central de estoque</h2>
            <p className="mt-1 text-sm text-[color:var(--color-muted)]">
              Cadastre por tipo, registre entradas e saidas e acompanhe itens sem saldo.
            </p>
          </div>
          <span className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
            Fluxo operacional
          </span>
        </div>
        <div className="mt-4 grid gap-2 text-xs sm:grid-cols-3">
          <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-2 text-[color:var(--color-muted)]">
            Equipamento: controle patrimonial, sem movimentacao de saldo.
          </div>
          <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-2 text-[color:var(--color-muted)]">
            Reagente: validade, risco e identificacao tecnica.
          </div>
          <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-2 text-[color:var(--color-muted)]">
            Consumivel: reposicao recorrente e descarte.
          </div>
        </div>
      </Card>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Link
          href="/dashboard/estoque/adicionar/equipamento"
          className="rounded-[var(--radius-lg)] border border-sky-500/35 bg-gradient-to-br from-sky-500/12 to-[color:var(--color-surface)] p-4 text-sm transition hover:-translate-y-0.5"
        >
          <p className="flex items-center gap-2 font-semibold text-[color:var(--color-fg)]">
            <Icons.box className="h-4 w-4" aria-hidden="true" />
            Adicionar equipamento
          </p>
          <p className="mt-1 text-xs text-[color:var(--color-muted)]">Cadastro patrimonial dedicado</p>
        </Link>

        <Link
          href="/dashboard/estoque/adicionar/reagente"
          className="rounded-[var(--radius-lg)] border border-amber-500/35 bg-gradient-to-br from-amber-500/12 to-[color:var(--color-surface)] p-4 text-sm transition hover:-translate-y-0.5"
        >
          <p className="flex items-center gap-2 font-semibold text-[color:var(--color-fg)]">
            <Icons.flask className="h-4 w-4" aria-hidden="true" />
            Adicionar reagente
          </p>
          <p className="mt-1 text-xs text-[color:var(--color-muted)]">Com validade e risco</p>
        </Link>

        <Link
          href="/dashboard/estoque/adicionar/consumivel"
          className="rounded-[var(--radius-lg)] border border-emerald-500/35 bg-gradient-to-br from-emerald-500/12 to-[color:var(--color-surface)] p-4 text-sm transition hover:-translate-y-0.5"
        >
          <p className="flex items-center gap-2 font-semibold text-[color:var(--color-fg)]">
            <Icons.check className="h-4 w-4" aria-hidden="true" />
            Adicionar consumível
          </p>
          <p className="mt-1 text-xs text-[color:var(--color-muted)]">Controle de descarte</p>
        </Link>

        <Link
          href="/dashboard/estoque?mov_focus=1#movimentacao"
          className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] p-4 text-sm transition hover:-translate-y-0.5"
        >
          <p className="flex items-center gap-2 font-semibold text-[color:var(--color-fg)]">
            <Icons.chart className="h-4 w-4" aria-hidden="true" />
            Registrar movimentação
          </p>
          <p className="mt-1 text-xs text-[color:var(--color-muted)]">Entradas, saídas e ajustes</p>
        </Link>

        <Link
          href="/dashboard/estoque/consulta?saldo=zero"
          className="rounded-[var(--radius-lg)] border border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] p-4 text-sm transition hover:-translate-y-0.5"
        >
          <p className="flex items-center gap-2 font-semibold text-[color:var(--tone-danger-fg)]">
            <Icons.search className="h-4 w-4" aria-hidden="true" />
            Itens com saldo zero
          </p>
          <p className="mt-1 text-xs text-[color:var(--tone-danger-fg)]">Veja faltas para reposição</p>
        </Link>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Itens cadastrados"
          value={String(itemCount.count ?? 0)}
          hint="Catálogo de materiais"
          emphasis="info"
        />
        <MetricCard
          title="Labs com estoque"
          value={String(labsComEstoqueCount.count ?? 0)}
          hint="Estrutura ativa"
          emphasis="violet"
        />
        <MetricCard
          title="Movimentações no mês"
          value={String(movimentacoesMesCount.count ?? 0)}
          hint="Entradas, saídas e ajustes"
          emphasis="warning"
        />
        <MetricCard
          title="Saldo total"
          value={formatNumber(saldoTotal)}
          hint="Soma das quantidades"
          emphasis="success"
        />
      </section>

      <div className="space-y-6">
          <Card className="p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                  Filtros de movimentação
                </h2>
                <p className="mt-1 text-sm text-[color:var(--color-muted)]">
                  Filtre por tipo, laboratório, item, vínculo com aula e período.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-1 text-xs font-semibold text-[color:var(--color-muted)]">
                  {movimentacoes.length} registro(s)
                </span>
                <Link
                  href="/dashboard/estoque"
                  className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)] transition hover:border-[color:var(--color-fg)] hover:text-[color:var(--color-fg)]"
                >
                  Limpar filtros
                </Link>
              </div>
            </div>

            <form
              action="/dashboard/estoque"
              method="get"
              className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3"
            >
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Buscar
                </label>
                <Input
                  name="mov_q"
                  defaultValue={movementFilters.term}
                  placeholder="Item, laboratório, turma ou técnico"
                  className="h-11 min-w-0"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Tipo
                </label>
                <select
                  name="mov_tipo"
                  defaultValue={movementFilters.tipo}
                  className="h-11 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
                >
                  <option value="all">Todos os tipos</option>
                  <option value="E">Entrada</option>
                  <option value="S">Saída</option>
                  <option value="A">Ajuste</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Laboratório
                </label>
                <FkAutocomplete
                  name="mov_lab"
                  defaultValue={selectedMovLabLookup}
                  placeholder="Digite o laboratório (nome ou #ID)"
                  options={(laboratorios ?? []).map((lab) => lab.nome_lab + " | #" + lab.id_lab)}
                  className="h-11 min-w-0"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Item
                </label>
                <FkAutocomplete
                  name="mov_item"
                  defaultValue={selectedMovItemLookup}
                  placeholder="Digite o item (nome ou #ID)"
                  options={(itens ?? []).map(
                    (item) =>
                      item.nome_item + " (" + item.unidade_medida + ") [" + item.tipo_controle + "] | #" + item.id_item,
                  )}
                  className="h-11 min-w-0"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Aula
                </label>
                <select
                  name="mov_aula"
                  defaultValue={movementFilters.aula}
                  className="h-11 w-full min-w-0 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]"
                >
                  <option value="all">Com e sem aula</option>
                  <option value="with">Somente com aula</option>
                  <option value="without">Somente sem aula</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
                  Período
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    name="mov_inicio"
                    type="date"
                    defaultValue={movementFilters.dataInicio ?? ""}
                    className="h-11 min-w-0"
                  />
                  <Input
                    name="mov_fim"
                    type="date"
                    defaultValue={movementFilters.dataFim ?? ""}
                    className="h-11 min-w-0"
                  />
                </div>
              </div>

              <div className="flex items-end md:col-span-2 xl:col-span-3 xl:justify-end">
                <Button
                  type="submit"
                  variant="secondary"
                  className={"w-full md:w-auto md:min-w-[160px] " + subtleBlueButtonClass}
                >
                  <Icons.filter aria-hidden="true" className="h-5 w-5" />
                  Aplicar filtros
                </Button>
              </div>
            </form>

            {hasFilters ? (
              <div className="mt-4 space-y-2 border-t border-[color:var(--color-border)] pt-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
                  Filtros ativos
                </p>
                <div className="flex flex-wrap gap-2">
                  {activeFilterLabels.map((label) => (
                    <span
                      key={label}
                      className="rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-2 py-0.5 text-[11px] text-[color:var(--color-muted)]"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </Card>

        <div className="space-y-6">
          <div className="grid gap-6 xl:grid-cols-2">
            <Card className="p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                Cadastros por categoria
              </h2>
              <p className="mt-2 text-sm text-[color:var(--color-muted)]">
                Cada tipo possui página isolada para reduzir erros e facilitar o preenchimento.
              </p>

              <div className="mt-4 space-y-2">
                <Link
                  href="/dashboard/estoque/adicionar/equipamento"
                  className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-sm text-[color:var(--tone-info-fg)]"
                >
                  <Icons.box className="h-4 w-4" aria-hidden="true" />
                  Adicionar equipamento
                </Link>
                <Link
                  href="/dashboard/estoque/adicionar/reagente"
                  className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] px-3 py-2 text-sm text-[color:var(--tone-warning-fg)]"
                >
                  <Icons.flask className="h-4 w-4" aria-hidden="true" />
                  Adicionar reagente
                </Link>
                <Link
                  href="/dashboard/estoque/adicionar/consumivel"
                  className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] px-3 py-2 text-sm text-[color:var(--tone-success-fg)]"
                >
                  <Icons.check className="h-4 w-4" aria-hidden="true" />
                  Adicionar consumível
                </Link>
              </div>
            </Card>

            <Card
              id="movimentacao"
              className={
                focusMovimentacao
                  ? "border-[color:var(--color-accent)]/50 p-5 ring-2 ring-[color:var(--color-accent)]/20 sm:p-6"
                  : "p-5 sm:p-6"
              }
            >
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                Registrar movimentação
              </h2>

              <div className="mt-4 grid gap-2 text-xs sm:grid-cols-3">
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] px-3 py-2 text-[color:var(--tone-success-fg)]">
                  Entrada: soma no saldo.
                </div>
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] px-3 py-2 text-[color:var(--tone-danger-fg)]">
                  Saída: reduz o saldo.
                </div>
                <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] px-3 py-2 text-[color:var(--tone-warning-fg)]">
                  Ajuste: exige direção + ou -.
                </div>
              </div>
              <div className="mt-2 rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-xs text-[color:var(--tone-info-fg)]">
                Equipamentos não entram em movimentações de saldo.
              </div>

              <form action={registerMovimentacaoEstoque} className="mt-4 space-y-3">
                <div className="space-y-1">
                  <FkAutocomplete
                    name="lab_search"
                    placeholder="Digite o laboratório (nome ou #ID)"
                    options={(laboratorios ?? []).map((lab) => `${lab.nome_lab} | #${lab.id_lab}`)}
                    required
                  />
                  <p className="px-1 text-xs text-[color:var(--color-muted)]">
                    Digite para filtrar e selecione uma sugestão.
                  </p>
                </div>
                <div className="space-y-1">
                  <FkAutocomplete
                    name="item_search"
                    placeholder="Digite o item movimentável (nome ou #ID)"
                    options={itensMovimentaveis.map(
                      (item) =>
                        `${item.nome_item} (${item.unidade_medida}) [${item.tipo_controle}] | #${item.id_item}`,
                    )}
                    required
                  />
                  <p className="px-1 text-xs text-[color:var(--color-muted)]">
                    Itens com o mesmo nome podem ser diferenciados pelo #ID.
                  </p>
                </div>
                {itensMovimentaveis.length === 0 ? (
                  <p className="text-xs text-[color:var(--color-muted)]">
                    Nenhum reagente/consumível disponível para movimentação.
                  </p>
                ) : null}

                <div className="grid grid-cols-2 gap-3">
                  <select
                    name="tipo_movimentacao"
                    className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
                    defaultValue="E"
                    required
                  >
                    <option value="E">Entrada (E)</option>
                    <option value="S">Saída (S)</option>
                    <option value="A">Ajuste (A)</option>
                  </select>
                  <select
                    name="direcao_ajuste"
                    className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
                    defaultValue=""
                  >
                    <option value="">Direção do ajuste</option>
                    <option value="+">+</option>
                    <option value="-">-</option>
                  </select>
                </div>

                <Input
                  name="qtd_movimentacao"
                  type="number"
                  min="0.0001"
                  step="0.0001"
                  placeholder="Quantidade"
                  required
                />

                <div className="space-y-1">
                  <FkAutocomplete
                    name="id_aula"
                    placeholder="Aula vinculada (opcional) - digite nome ou #ID"
                    options={aulaLookupOptions}
                  />
                </div>

                <textarea
                  name="observacao"
                  className="min-h-24 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm shadow-sm"
                  placeholder="Observação (opcional)"
                />

                <Button type="submit" variant="secondary" className={"w-full " + subtleBlueButtonClass}>
                  <Icons.check aria-hidden="true" className="h-5 w-5" />
                  Registrar movimentação
                </Button>
              </form>
            </Card>
          </div>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">Saldo atual</h2>
              <span className="text-sm text-[color:var(--color-muted)]">
                {saldos?.length ?? 0} registros
              </span>
            </div>
            {saldos && saldos.length > 0 ? (
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                      <th className="px-2 py-2 font-medium">Laboratório</th>
                      <th className="px-2 py-2 font-medium">Item</th>
                      <th className="px-2 py-2 font-medium">Tipo</th>
                      <th className="px-2 py-2 font-medium">Quantidade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {saldos.map((saldo, idx) => {
                      const tipo = itemTypeTag(saldo.item?.tipo_controle ?? "C");

                      return (
                        <tr
                          key={`${saldo.id_estoque}-${saldo.id_item}-${idx}`}
                          className="border-b border-[color:var(--color-border)] last:border-b-0"
                        >
                          <td className="px-2 py-3">{saldo.estoque?.laboratorio?.nome_lab ?? "-"}</td>
                          <td className="px-2 py-3">
                            {saldo.item?.nome_item ?? "-"}
                            <span className="ml-2 text-xs text-[color:var(--color-muted)]">
                              ({saldo.item?.unidade_medida ?? "-"})
                            </span>
                          </td>
                          <td className="px-2 py-3">
                            <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tipo.className}`}>
                              {tipo.label}
                            </span>
                          </td>
                          <td className="px-2 py-3 font-semibold">
                            {formatNumber(Number(saldo.quantidade_atual ?? 0))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-4 text-sm text-[color:var(--color-muted)]">
                Ainda não há saldos registrados.
              </p>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
                Últimas movimentações
              </h2>
              <span className="text-sm text-[color:var(--color-muted)]">
                {movimentacoes.length} registro(s)
              </span>
            </div>

            {!selectedEstoque && movementFilters.idLab ? (
              <p className="mt-4 rounded-[var(--radius-lg)] border border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] px-3 py-2 text-sm text-[color:var(--tone-warning-fg)]">
                O laboratório filtrado ainda não possui histórico de movimentação.
              </p>
            ) : null}

            {movimentacoes.length > 0 ? (
              <div className="mt-4 overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-[color:var(--color-border)] text-left text-[color:var(--color-muted)]">
                      <th className="px-2 py-2 font-medium">Quando</th>
                      <th className="px-2 py-2 font-medium">Laboratório</th>
                      <th className="px-2 py-2 font-medium">Item</th>
                      <th className="px-2 py-2 font-medium">Mov.</th>
                      <th className="px-2 py-2 font-medium">Qtd.</th>
                      <th className="px-2 py-2 font-medium">Aula</th>
                      <th className="px-2 py-2 font-medium">Responsável</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movimentacoes.map((mov) => {
                      const movement = movementTag(
                        mov.tipo_movimentacao,
                        mov.direcao_ajuste,
                      );
                      const itemType = itemTypeTag(
                        mov.estoque_item?.item?.tipo_controle ?? "C",
                      );

                      return (
                        <tr
                          key={mov.id_movimentacao}
                          className="border-b border-[color:var(--color-border)] last:border-b-0"
                        >
                          <td className="px-2 py-3">{formatDateTime(mov.data_movimentacao)}</td>
                          <td className="px-2 py-3">
                            {mov.estoque_item?.estoque?.laboratorio?.nome_lab ?? "-"}
                          </td>
                          <td className="px-2 py-3">
                            {mov.estoque_item?.item?.nome_item ?? "-"}
                            <span className="ml-2 text-xs text-[color:var(--color-muted)]">
                              ({mov.estoque_item?.item?.unidade_medida ?? "-"})
                            </span>
                            <span
                              className={`ml-2 inline-flex rounded-full border px-2 py-0.5 text-[10px] ${itemType.className}`}
                            >
                              {itemType.label}
                            </span>
                          </td>
                          <td className="px-2 py-3">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${movement.className}`}
                            >
                              {movement.label}
                            </span>
                          </td>
                          <td className="px-2 py-3 font-semibold">
                            {formatNumber(Number(mov.qtd_movimentacao ?? 0))}
                          </td>
                          <td className="px-2 py-3">
                            {mov.aula ? (
                              <>
                                <p className="font-medium text-[color:var(--color-fg)]">
                                  {formatAulaIdentificacao(mov.aula)}
                                </p>
                                <p className="text-xs text-[color:var(--color-muted)]">
                                  {formatDate(mov.aula.data_aula)} {mov.aula.inicio_aula.slice(0, 5)}
                                </p>
                              </>
                            ) : (
                              <span className="text-[color:var(--color-muted)]">Sem vínculo</span>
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
              <p className="mt-4 text-sm text-[color:var(--color-muted)]">
                Nenhuma movimentação encontrada para os filtros atuais.
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
