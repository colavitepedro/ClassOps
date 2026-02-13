"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";

type LabOption = {
  id_lab: number;
  nome_lab: string;
};

type MovementItemOption = {
  id_item: number;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: "B" | "C";
  lab_ids: number[];
};

type StockMovementFormProps = {
  action: (formData: FormData) => void | Promise<void>;
  labs: LabOption[];
  items: MovementItemOption[];
  aulaOptions: string[];
  buttonClassName: string;
};

function parseIdToken(value: string) {
  const match = value.match(/#(\d+)\s*$/);
  if (!match) {
    return null;
  }

  const parsed = Number(match[1]);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

function toItemOptionLabel(item: MovementItemOption) {
  return `${item.nome_item} (${item.unidade_medida}) [${item.tipo_controle}] | #${item.id_item}`;
}

export function StockMovementForm({
  action,
  labs,
  items,
  aulaOptions,
  buttonClassName,
}: StockMovementFormProps) {
  const [labLookupValue, setLabLookupValue] = React.useState("");

  const selectedLabId = React.useMemo(() => parseIdToken(labLookupValue), [labLookupValue]);

  const allItemOptions = React.useMemo(
    () => items.map(toItemOptionLabel).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [items],
  );

  const scopedItems = React.useMemo(() => {
    if (!selectedLabId) {
      return [] as MovementItemOption[];
    }

    return items.filter((item) => item.lab_ids.includes(selectedLabId));
  }, [items, selectedLabId]);

  const filteredItemOptions = React.useMemo(() => {
    if (!selectedLabId) {
      return allItemOptions;
    }

    if (scopedItems.length === 0) {
      return allItemOptions;
    }

    return scopedItems
      .map(toItemOptionLabel)
      .sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [allItemOptions, scopedItems, selectedLabId]);

  const showingFallbackCatalog = Boolean(selectedLabId && scopedItems.length === 0);

  return (
    <form action={action} className="mt-4 space-y-3">
      <div className="space-y-1">
        <FkAutocomplete
          name="lab_search"
          placeholder="Digite o laboratório (nome ou #ID)"
          options={labs.map((lab) => `${lab.nome_lab} | #${lab.id_lab}`)}
          onValueChange={setLabLookupValue}
          required
        />
        <p className="px-1 text-xs text-[color:var(--color-muted)]">
          Digite para filtrar e selecione uma sugestao.
        </p>
      </div>

      <div className="space-y-1">
        <FkAutocomplete
          name="item_search"
          placeholder="Digite o item movimentável (nome ou #ID)"
          options={filteredItemOptions}
          required
        />
        {selectedLabId ? (
          <p className="px-1 text-xs text-[color:var(--color-muted)]">
            {showingFallbackCatalog
              ? "Nao ha itens com historico nesse laboratorio. Exibindo catalogo permitido."
              : `${scopedItems.length} item(ns) disponivel(is) para o laboratorio selecionado.`}
          </p>
        ) : (
          <p className="px-1 text-xs text-[color:var(--color-muted)]">
            Selecione o laboratorio primeiro para priorizar os itens desse estoque.
          </p>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-[color:var(--color-muted)]">
          Nenhum reagente/consumivel disponivel para movimentacao.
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
          <option value="S">Saida (S)</option>
          <option value="A">Ajuste (A)</option>
        </select>
        <select
          name="direcao_ajuste"
          className="h-11 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm shadow-sm"
          defaultValue=""
        >
          <option value="">Direcao do ajuste</option>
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
          options={aulaOptions}
        />
        <p className="px-1 text-xs text-[color:var(--color-muted)]">
          A aula vinculada precisa ser do mesmo laboratorio da movimentacao.
        </p>
      </div>

      <textarea
        name="observacao"
        className="min-h-24 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm shadow-sm"
        placeholder="Observacao (opcional)"
      />

      <Button type="submit" variant="secondary" className={`w-full ${buttonClassName}`}>
        <Icons.check aria-hidden="true" className="h-5 w-5" />
        Registrar movimentacao
      </Button>
    </form>
  );
}

