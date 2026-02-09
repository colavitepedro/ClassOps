import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { CreateItemEstoqueForm } from "@/components/estoque/CreateItemEstoqueForm";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { requireTecnico } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { createItemEstoque, registerMovimentacaoEstoque } from "./actions";

type SearchParams = Promise<{
  error?: string;
  message?: string;
}>;

interface EstoquePageProps {
  searchParams: SearchParams;
}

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

export default async function EstoquePage({ searchParams }: EstoquePageProps) {
  const session = await requireTecnico();
  const isAdmin = session.tecnico.is_admin;
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const monthStart = monthStartIso();

  const [
    { data: laboratorios },
    { data: itens },
    { data: aulas },
    { data: saldos },
    { data: movimentacoes },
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
      .select("id_aula, data_aula, inicio_aula, turma:id_turma(codigo_turma)")
      .order("data_aula", { ascending: false })
      .limit(50),
    supabase
      .from("estoque_item")
      .select(
        "id_estoque, id_item, quantidade_atual, estoque:id_estoque(id_lab, laboratorio:id_lab(nome_lab)), item:id_item(nome_item, unidade_medida, tipo_controle)",
      )
      .order("id_estoque", { ascending: false }),
    supabase
      .from("movimentacao_estoque")
      .select(
        "id_movimentacao, data_movimentacao, tipo_movimentacao, direcao_ajuste, qtd_movimentacao, observacao, tecnico:id_tec(nome_tec), aula:id_aula(data_aula,inicio_aula,turma:id_turma(codigo_turma)), estoque_item:fk_mov_estoque_item(estoque:id_estoque(id_lab,laboratorio:id_lab(nome_lab)), item:id_item(nome_item,unidade_medida,tipo_controle))",
      )
      .order("data_movimentacao", { ascending: false })
      .limit(40),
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
  const itensMovimentaveis = (itens ?? []).filter(
    (item) => item.tipo_controle !== "A",
  );

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title="Estoque"
        description="Controle entradas, saídas e ajustes com saldo automático por laboratório."
        createHref="/dashboard/estoque/consulta"
        createLabel="Consultar estoque"
      />
      <FeedbackBanner error={params.error} message={params.message} />

      <Card className="overflow-hidden p-0">
        <div className="bg-gradient-to-r from-sky-600 via-indigo-600 to-emerald-600 px-5 py-5 text-white sm:px-6">
          <h2 className="text-xl font-semibold">Painel de Estoque Operacional</h2>
          <p className="mt-1 text-sm text-white/90">
            Fluxo recomendado: 1) escolha o tipo de item, 2) cadastre, 3) registre movimentações.
          </p>
        </div>
        <div className="grid gap-3 bg-[color:var(--color-surface-muted)] px-5 py-4 text-xs sm:grid-cols-3 sm:px-6">
          <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-3 py-2 text-[color:var(--tone-info-fg)]">
            Equipamento: cadastro patrimonial, sem movimentação de saldo.
          </div>
          <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] px-3 py-2 text-[color:var(--tone-warning-fg)]">
            Reagente: validade, risco e identificadores.
          </div>
          <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] px-3 py-2 text-[color:var(--tone-success-fg)]">
            Consumível: tipo e informação de descarte.
          </div>
        </div>
      </Card>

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

      <div className="grid gap-6 xl:grid-cols-2">
        {isAdmin ? (
          <Card className="p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Cadastro de item
            </h2>
            <CreateItemEstoqueForm action={createItemEstoque} />
          </Card>
        ) : (
          <Card className="p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
              Catálogo de itens
            </h2>
            <p className="mt-2 text-sm text-[color:var(--color-muted)]">
              O cadastro de itens é gerenciado pelo administrador. Você pode registrar movimentações e consultar o saldo
              dos seus laboratórios.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" type="button" className="w-full sm:w-auto" disabled>
                <Icons.plus aria-hidden="true" className="h-5 w-5" />
                Criar item (Admin)
              </Button>
            </div>
          </Card>
        )}

        <Card className="p-5 sm:p-6">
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
            <select
              name="id_lab"
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
              defaultValue=""
              required
            >
              <option value="" disabled>
                Selecione o laboratório
              </option>
              {laboratorios?.map((lab) => (
                <option key={lab.id_lab} value={lab.id_lab}>
                  {lab.nome_lab}
                </option>
              ))}
            </select>
            <select
              name="id_item"
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
              defaultValue=""
              required
            >
              <option value="" disabled>
                Selecione o item movimentável
              </option>
              {itensMovimentaveis.map((item) => (
                <option key={item.id_item} value={item.id_item}>
                  {item.nome_item} ({item.unidade_medida}) [{item.tipo_controle}]
                </option>
              ))}
            </select>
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

            <select
              name="id_aula"
              className="h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
              defaultValue=""
            >
              <option value="">Sem vínculo com aula</option>
              {aulas?.map((aula) => (
                <option key={aula.id_aula} value={aula.id_aula}>
                  #{aula.id_aula} - {aula.turma?.codigo_turma ?? "Turma"} | {aula.data_aula} {aula.inicio_aula.slice(0, 5)}
                </option>
              ))}
            </select>

            <textarea
              name="observacao"
              className="min-h-24 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm shadow-sm"
              placeholder="Observação (opcional)"
            />

            <Button type="submit" className="w-full">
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
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
            Últimas movimentações
          </h2>
          <span className="text-sm text-[color:var(--color-muted)]">
            {movimentacoes?.length ?? 0} registros
          </span>
        </div>
        {movimentacoes && movimentacoes.length > 0 ? (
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
                        {mov.aula
                          ? `${mov.aula.turma?.codigo_turma ?? "Turma"} | ${mov.aula.data_aula}`
                          : "-"}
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
            Nenhuma movimentação registrada.
          </p>
        )}
      </Card>
    </div>
  );
}
