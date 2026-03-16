"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";

type TipoControle = "A" | "B" | "C";

export type AulaMaterialEditorRow = {
  id_item: number;
  item_label: string;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: TipoControle;
  qtd_planejada: number;
  qtd_usada: number;
  qtd_sincronizada: number;
  saldo_atual_lab: number;
  divergencia: number;
};

type MaterialFormRow = {
  key: string;
  idItemValue: string;
  itemLabel: string;
  nomeItem: string;
  unidade: string;
  tipoControle: TipoControle;
  qtdPlanejada: string;
  qtdUsada: string;
  qtdSincronizada: number;
  saldoAtualLab: number;
  divergencia: number;
  isExisting: boolean;
};

type AulaMaterialsEditorProps = {
  aulaId: number;
  labId: number;
  monthKey?: string | null;
  action: (formData: FormData) => void | Promise<void>;
  rows: AulaMaterialEditorRow[];
  buttonClassName: string;
};

function formatNumber(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(value);
}

function toFormRow(row: AulaMaterialEditorRow): MaterialFormRow {
  return {
    key: `existing-${row.id_item}`,
    idItemValue: String(row.id_item),
    itemLabel: row.item_label,
    nomeItem: row.nome_item,
    unidade: row.unidade_medida,
    tipoControle: row.tipo_controle,
    qtdPlanejada: String(row.qtd_planejada ?? 0),
    qtdUsada: String(row.qtd_usada ?? 0),
    qtdSincronizada: row.qtd_sincronizada,
    saldoAtualLab: row.saldo_atual_lab,
    divergencia: row.divergencia,
    isExisting: true,
  };
}

function makeNewRow(index: number): MaterialFormRow {
  return {
    key: `new-${index}`,
    idItemValue: "",
    itemLabel: "",
    nomeItem: "Novo item",
    unidade: "-",
    tipoControle: "C",
    qtdPlanejada: "0",
    qtdUsada: "0",
    qtdSincronizada: 0,
    saldoAtualLab: 0,
    divergencia: 0,
    isExisting: false,
  };
}

function divergenceTone(divergencia: number) {
  if (Math.abs(divergencia) <= 0.0001) {
    return "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]";
  }

  return "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]";
}

export function AulaMaterialsEditor({
  aulaId,
  labId,
  monthKey,
  action,
  rows,
  buttonClassName,
}: AulaMaterialsEditorProps) {
  const nextIdRef = React.useRef(rows.length + 1);
  const [formRows, setFormRows] = React.useState<MaterialFormRow[]>(
    rows.length > 0 ? rows.map(toFormRow) : [makeNewRow(0)],
  );

  const updateRow = React.useCallback(
    (key: string, updater: (row: MaterialFormRow) => MaterialFormRow) => {
      setFormRows((current) =>
        current.map((row) => (row.key === key ? updater(row) : row)),
      );
    },
    [],
  );

  const addRow = React.useCallback(() => {
    const nextId = nextIdRef.current;
    nextIdRef.current += 1;
    setFormRows((current) => [...current, makeNewRow(nextId)]);
  }, []);

  const removeRow = React.useCallback((key: string) => {
    setFormRows((current) =>
      current.flatMap((row) => {
        if (row.key !== key) {
          return [row];
        }

        if (row.isExisting) {
          return [
            {
              ...row,
              qtdPlanejada: "0",
              qtdUsada: "0",
            },
          ];
        }

        return [];
      }),
    );
  }, []);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id_aula" value={aulaId} />
      {monthKey ? <input type="hidden" name="mes" value={monthKey} /> : null}

      <div className="space-y-3">
        {formRows.map((row) => (
          <div
            key={row.key}
            className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                {row.isExisting ? (
                  <>
                    <input type="hidden" name="id_item[]" value={row.idItemValue} />
                    <p className="text-sm font-semibold text-[color:var(--color-fg)]">
                      {row.nomeItem}
                    </p>
                    <p className="mt-1 text-xs text-[color:var(--color-muted)]">
                      {row.unidade} | {row.tipoControle === "B" ? "Reagente" : row.tipoControle === "C" ? "Consumível" : "Equipamento"}
                    </p>
                  </>
                ) : (
                  <div className="space-y-2">
                    <FkAutocomplete
                      name="id_item[]"
                      defaultValue={row.idItemValue}
                      placeholder="Digite o item movimentável (nome ou #ID)"
                      lookupEndpoint="/api/lookups/itens"
                      lookupParams={{ lab_id: labId, only_movable: true }}
                      onValueChange={(value) => {
                        updateRow(row.key, (current) => ({
                          ...current,
                          idItemValue: value,
                        }));
                      }}
                    />
                    <p className="text-xs text-[color:var(--color-muted)]">
                      A busca mostra apenas reagentes e consumíveis do laboratório da aula.
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => removeRow(row.key)}
                className="inline-flex items-center gap-1 rounded-full border border-[color:var(--color-danger)]/35 px-3 py-1 text-xs font-semibold text-[color:var(--color-danger)]"
              >
                <Icons.trash aria-hidden="true" className="h-3.5 w-3.5" />
                {row.isExisting ? "Zerar linha" : "Remover"}
              </button>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_auto_auto_auto]">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
                  Qtd. planejada
                </label>
                <Input
                  name="qtd_planejada[]"
                  type="number"
                  min="0"
                  step="0.0001"
                  value={row.qtdPlanejada}
                  onChange={(event) =>
                    updateRow(row.key, (current) => ({
                      ...current,
                      qtdPlanejada: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
                  Qtd. usada
                </label>
                <Input
                  name="qtd_usada[]"
                  type="number"
                  min="0"
                  step="0.0001"
                  value={row.qtdUsada}
                  onChange={(event) =>
                    updateRow(row.key, (current) => ({
                      ...current,
                      qtdUsada: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)]">
                  Saldo lab
                </p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">
                  {formatNumber(row.saldoAtualLab)}
                </p>
              </div>

              <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)]">
                  Já sincron.
                </p>
                <p className="mt-1 text-sm font-semibold text-[color:var(--color-fg)]">
                  {formatNumber(row.qtdSincronizada)}
                </p>
              </div>

              <div className={`rounded-[var(--radius-lg)] border px-3 py-2 ${divergenceTone(row.divergencia)}`}>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em]">
                  Pendência
                </p>
                <p className="mt-1 text-sm font-semibold">
                  {formatNumber(Math.abs(row.divergencia))}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" onClick={addRow}>
          <Icons.plus aria-hidden="true" className="h-4 w-4" />
          Adicionar item
        </Button>
        <Button type="submit" variant="secondary" className={buttonClassName}>
          <Icons.check aria-hidden="true" className="h-4 w-4" />
          Salvar materiais da aula
        </Button>
      </div>
    </form>
  );
}
