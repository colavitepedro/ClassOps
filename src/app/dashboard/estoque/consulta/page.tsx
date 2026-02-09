import Link from "next/link";

import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { ConfirmActionForm } from "@/components/ui/confirm-action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  deleteItemEstoqueQuick,
  quickAdjustStock,
  updateItemEstoqueQuick,
} from "./actions";

const listPath = "/dashboard/estoque/consulta";

type SearchParams = Promise<{
  error?: string;
  message?: string;
  q?: string;
  tipo?: string;
  id_lab?: string;
  saldo?: string;
  ordem?: string;
}>;

interface EstoqueConsultaPageProps {
  searchParams: SearchParams;
}

interface StockRow {
  id_estoque: number;
  id_item: number;
  quantidade_atual: number;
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
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(value);
}

function parseTipo(value: string | undefined) {
  if (value === "A" || value === "B" || value === "C") {
    return value;
  }
  return "all" as const;
}

function parseIdLab(value: string | undefined) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

function parseOrdem(value: string | undefined) {
  if (value === "saldo_desc" || value === "saldo_asc") {
    return value;
  }
  return "nome" as const;
}

function itemTypeTag(tipo: "A" | "B" | "C") {
  if (tipo === "A") {
    return {
      label: "Equipamento",
      className:
        "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]",
      panelClass:
        "border-sky-500/35 bg-gradient-to-br from-sky-500/12 to-[color:var(--color-surface)]",
    };
  }

  if (tipo === "B") {
    return {
      label: "Reagente",
      className:
        "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
      panelClass:
        "border-amber-500/35 bg-gradient-to-br from-amber-500/12 to-[color:var(--color-surface)]",
    };
  }

  return {
    label: "Consumível",
    className:
      "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
    panelClass:
      "border-emerald-500/35 bg-gradient-to-br from-emerald-500/12 to-[color:var(--color-surface)]",
  };
}

export default async function EstoqueConsultaPage({
  searchParams,
}: EstoqueConsultaPageProps) {
  const session = await requireTecnico();
  const isAdmin = session.tecnico.is_admin;
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const termo = (params.q ?? "").trim();
  const termoLower = termo.toLowerCase();
  const tipo = parseTipo(params.tipo);
  const idLab = parseIdLab(params.id_lab);
  const somenteComSaldo = params.saldo === "1";
  const ordem = parseOrdem(params.ordem);

  const [{ data: laboratorios }, { data: rowsRaw }] = await Promise.all([
    supabase.from("laboratorio").select("id_lab, nome_lab").order("nome_lab"),
    supabase
      .from("estoque_item")
      .select(
        "id_estoque, id_item, quantidade_atual, estoque:id_estoque(id_lab,laboratorio:id_lab(nome_lab)), item:id_item(id_item,nome_item,unidade_medida,tipo_controle)",
      )
      .order("id_item", { ascending: true }),
  ]);

  const rows = (rowsRaw ?? []) as StockRow[];

  let filtered = rows.filter((row) => {
    const nomeItem = row.item?.nome_item ?? "";
    const nomeLab = row.estoque?.laboratorio?.nome_lab ?? "";
    const tipoItem = row.item?.tipo_controle ?? "C";
    const quantidade = Number(row.quantidade_atual ?? 0);
    const rowLabId = row.estoque?.id_lab ?? 0;

    if (termoLower) {
      const match =
        nomeItem.toLowerCase().includes(termoLower) ||
        nomeLab.toLowerCase().includes(termoLower);
      if (!match) {
        return false;
      }
    }

    if (tipo !== "all" && tipoItem !== tipo) {
      return false;
    }

    if (idLab && rowLabId !== idLab) {
      return false;
    }

    if (somenteComSaldo && quantidade <= 0) {
      return false;
    }

    return true;
  });

  filtered = filtered.sort((a, b) => {
    if (ordem === "saldo_desc") {
      return Number(b.quantidade_atual ?? 0) - Number(a.quantidade_atual ?? 0);
    }

    if (ordem === "saldo_asc") {
      return Number(a.quantidade_atual ?? 0) - Number(b.quantidade_atual ?? 0);
    }

    return (a.item?.nome_item ?? "").localeCompare(b.item?.nome_item ?? "", "pt-BR");
  });

  const saldoFiltrado = filtered.reduce(
    (acc, row) => acc + Number(row.quantidade_atual ?? 0),
    0,
  );
  const itensUnicos = new Set(filtered.map((row) => row.id_item)).size;
  const equipamentosNoFiltro = filtered.filter(
    (row) => (row.item?.tipo_controle ?? "C") === "A",
  ).length;
  const labsNoFiltro = new Set(
    filtered.map((row) => row.estoque?.id_lab).filter(Boolean),
  ).size;

  const returnParams = new URLSearchParams();
  if (termo) {
    returnParams.set("q", termo);
  }
  if (tipo !== "all") {
    returnParams.set("tipo", tipo);
  }
  if (idLab) {
    returnParams.set("id_lab", String(idLab));
  }
  if (somenteComSaldo) {
    returnParams.set("saldo", "1");
  }
  if (ordem !== "nome") {
    returnParams.set("ordem", ordem);
  }
  const returnTo =
    returnParams.size > 0 ? `${listPath}?${returnParams.toString()}` : listPath;

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Consulta de estoque"
        description="Filtre itens por laboratório, tipo e saldo. Faça edições rápidas e ajustes sem sair da lista."
        createHref="/dashboard/estoque"
        createLabel="Voltar ao painel de estoque"
      />
      <FeedbackBanner error={params.error} message={params.message} />

      <Card className="overflow-hidden p-0">
        <div className="bg-gradient-to-r from-black via-neutral-900 to-neutral-800 px-5 py-4 text-white sm:px-6">
          <h2 className="text-lg font-semibold">Filtros de consulta</h2>
          <p className="mt-1 text-xs text-white/80">
            Equipamentos aparecem no relatório, mas não aceitam movimentação de saldo.
          </p>
        </div>
        <div className="p-5 sm:p-6">
          <form
            action={listPath}
            method="get"
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6"
          >
            <div className="sm:col-span-2 xl:col-span-2">
              <Input name="q" defaultValue={termo} placeholder="Buscar item ou laboratório" />
            </div>

            <select
              name="tipo"
              defaultValue={tipo}
              className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            >
              <option value="all">Todos os tipos</option>
              <option value="A">Equipamento</option>
              <option value="B">Reagente</option>
              <option value="C">Consumível</option>
            </select>

            <select
              name="id_lab"
              defaultValue={idLab ? String(idLab) : ""}
              className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            >
              <option value="">Todos os laboratórios</option>
              {laboratorios?.map((lab) => (
                <option key={lab.id_lab} value={lab.id_lab}>
                  {lab.nome_lab}
                </option>
              ))}
            </select>

            <select
              name="ordem"
              defaultValue={ordem}
              className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
            >
              <option value="nome">Ordenar por nome</option>
              <option value="saldo_desc">Maior saldo</option>
              <option value="saldo_asc">Menor saldo</option>
            </select>

            <label className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm">
              <input
                type="checkbox"
                name="saldo"
                value="1"
                defaultChecked={somenteComSaldo}
                className="accent-[color:var(--color-accent)]"
              />
              Apenas com saldo
            </label>

            <Button type="submit" className="w-full sm:w-auto">
              <Icons.filter aria-hidden="true" className="h-5 w-5" />
              Aplicar filtros
            </Button>
          </form>
          <div className="mt-3">
            <Link
              href={listPath}
              className="text-sm text-[color:var(--color-muted)] transition hover:text-[color:var(--color-fg)] hover:underline"
            >
              Limpar filtros
            </Link>
          </div>
        </div>
      </Card>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard
          title="Registros filtrados"
          value={String(filtered.length)}
          hint="Linhas na consulta"
          emphasis="info"
        />
        <MetricCard
          title="Itens únicos"
          value={String(itensUnicos)}
          hint="Produtos diferentes"
          emphasis="violet"
        />
        <MetricCard
          title="Saldo no filtro"
          value={formatNumber(saldoFiltrado)}
          hint={`${labsNoFiltro} laboratório(s) | ${equipamentosNoFiltro} equipamento(s)`}
          emphasis="success"
        />
      </section>

      <Card className="p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Resultado da consulta
          </h2>
          <span className="text-sm text-[color:var(--color-muted)]">
            {filtered.length} registro(s)
          </span>
        </div>

        {filtered.length > 0 ? (
          <div className="mt-4 grid gap-3">
            {filtered.map((row) => {
              const tipoControle = row.item?.tipo_controle ?? "C";
              const tipo = itemTypeTag(tipoControle);
              const quantidade = Number(row.quantidade_atual ?? 0);
              const itemNome = row.item?.nome_item ?? "-";
              const itemUnidade = row.item?.unidade_medida ?? "-";
              const labNome = row.estoque?.laboratorio?.nome_lab ?? "-";
              const idLabRow = row.estoque?.id_lab ?? 0;
              const isEquipamento = tipoControle === "A";

              return (
                <article
                  key={`${row.id_estoque}-${row.id_item}`}
                  className={`rounded-[var(--radius-xl)] border p-4 shadow-sm ${tipo.panelClass}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-semibold text-[color:var(--color-fg)]">
                          {itemNome}
                        </p>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${tipo.className}`}
                        >
                          {tipo.label}
                        </span>
                        <span className="inline-flex rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-2 py-0.5 text-xs text-[color:var(--color-muted)]">
                          {labNome}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                        Unidade: {itemUnidade}
                      </p>
                    </div>

                    <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-2 text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)]">
                        Saldo
                      </p>
                      {isEquipamento ? (
                        <p className="text-xs font-semibold text-[color:var(--tone-info-fg)]">
                          Não movimentável
                        </p>
                      ) : (
                        <p
                          className={
                            quantidade > 0
                              ? "text-sm font-semibold text-[color:var(--tone-success-fg)]"
                              : "text-sm font-semibold text-[color:var(--tone-danger-fg)]"
                          }
                        >
                          {formatNumber(quantidade)}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 grid gap-2 lg:grid-cols-[1fr_1fr_auto]">
                    {isAdmin ? (
                      <details className="group">
                        <summary className="cursor-pointer rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1 text-xs font-medium text-[color:var(--color-fg)]">
                          Editar rápido
                        </summary>
                        <form
                          action={updateItemEstoqueQuick}
                          className="mt-2 space-y-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3"
                        >
                          <input type="hidden" name="id_item" value={row.id_item} />
                          <input type="hidden" name="return_to" value={returnTo} />
                          <Input name="nome_item" defaultValue={itemNome} required />
                          <Input name="unidade_medida" defaultValue={itemUnidade} required />
                          <Button type="submit" size="sm" className="w-full">
                            Salvar item
                          </Button>
                        </form>
                      </details>
                    ) : (
                      <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-xs text-[color:var(--color-muted)]">
                        Edição do catálogo: apenas administrador.
                      </div>
                    )}

                    {isEquipamento ? (
                      <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-xs text-[color:var(--tone-info-fg)]">
                        Equipamentos têm controle patrimonial e não permitem ajuste de saldo.
                      </div>
                    ) : (
                      <details className="group">
                        <summary className="cursor-pointer rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1 text-xs font-medium text-[color:var(--color-fg)]">
                          Ajustar saldo
                        </summary>
                        <form
                          action={quickAdjustStock}
                          className="mt-2 space-y-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3"
                        >
                          <input type="hidden" name="id_item" value={row.id_item} />
                          <input type="hidden" name="id_lab" value={idLabRow} />
                          <input type="hidden" name="return_to" value={returnTo} />
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              name="direcao_ajuste"
                              defaultValue="+"
                              className="h-9 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 text-xs"
                              required
                            >
                              <option value="+">Adicionar (+)</option>
                              <option value="-">Reduzir (-)</option>
                            </select>
                            <Input
                              name="qtd_movimentacao"
                              type="number"
                              min="0.0001"
                              step="0.0001"
                              placeholder="Quantidade"
                              required
                              className="h-9 text-xs"
                            />
                          </div>
                          <Input
                            name="observacao"
                            placeholder="Observação do ajuste"
                            className="h-9 text-xs"
                          />
                          <Button type="submit" size="sm" className="w-full">
                            Confirmar ajuste
                          </Button>
                        </form>
                      </details>
                    )}

                    {isAdmin ? (
                      <ConfirmActionForm
                        action={deleteItemEstoqueQuick}
                        confirmTitle="Excluir item do catálogo?"
                        confirmDescription="Confirme para excluir o item. A exclusão pode falhar se houver estoque/movimentações vinculadas."
                        confirmLabel="Excluir"
                        cancelLabel="Cancelar"
                        tone="danger"
                      >
                        <input type="hidden" name="id_item" value={row.id_item} />
                        <input type="hidden" name="return_to" value={returnTo} />
                        <button className="rounded-full border border-[color:var(--color-danger)]/40 bg-[color:var(--color-surface)] px-3 py-1 text-xs font-medium text-[color:var(--color-danger)]">
                          Excluir item
                        </button>
                      </ConfirmActionForm>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 text-sm text-[color:var(--color-muted)]">
            Nenhum registro encontrado para os filtros atuais.
          </p>
        )}
      </Card>
    </div>
  );
}
