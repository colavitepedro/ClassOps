"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { FkAutocomplete } from "@/components/ui/fk-autocomplete";
import { Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";

type StockMovementFormProps = {
  action: (formData: FormData) => void | Promise<void>;
  buttonClassName: string;
  labId?: number | null;
  labLabel?: string | null;
  returnTo?: string;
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

export function StockMovementForm({
  action,
  buttonClassName,
  labId = null,
  labLabel = null,
  returnTo,
}: StockMovementFormProps) {
  const [labLookupValue, setLabLookupValue] = React.useState(labLabel ?? "");
  const selectedLabId = React.useMemo(() => {
    if (labId) {
      return labId;
    }

    return parseIdToken(labLookupValue);
  }, [labId, labLookupValue]);

  React.useEffect(() => {
    if (labLabel) {
      setLabLookupValue(labLabel);
    }
  }, [labLabel]);

  return (
    <form action={action} className="mt-5 space-y-4">
      {returnTo ? <input type="hidden" name="return_to" value={returnTo} /> : null}
      {labId ? <input type="hidden" name="id_lab" value={labId} /> : null}

      {labId ? (
        <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-4 py-3.5 text-sm text-[color:var(--tone-info-fg)]">
          Laboratório: <strong className="font-semibold">{labLabel ?? `#${labId}`}</strong>
        </div>
      ) : (
        <FkAutocomplete
          name="lab_search"
          placeholder="Digite o laboratório"
          lookupEndpoint="/api/lookups/laboratorios"
          onValueChange={setLabLookupValue}
          required
        />
      )}

      <FkAutocomplete
        name="item_search"
        placeholder={
          selectedLabId ? "Digite o item" : "Selecione um laboratório primeiro"
        }
        lookupEndpoint="/api/lookups/itens"
        lookupParams={{
          lab_id: selectedLabId ?? undefined,
          only_movable: true,
        }}
        emptyMessage={
          selectedLabId
            ? "Nenhum item encontrado para este laboratório."
            : "Selecione um laboratório para carregar os itens."
        }
        disabled={!selectedLabId}
        required
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

      <FkAutocomplete
        name="id_aula"
        placeholder={
          selectedLabId
            ? "Aula vinculada (opcional)"
            : "Selecione um laboratório para filtrar as aulas"
        }
        lookupEndpoint="/api/lookups/aulas"
        lookupParams={{ lab_id: selectedLabId ?? undefined }}
        emptyMessage={
          selectedLabId
            ? "Nenhuma aula encontrada para este laboratório."
            : "Defina o laboratório antes de buscar uma aula."
        }
        disabled={!selectedLabId}
      />

      <textarea
        name="observacao"
        className="min-h-28 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm shadow-sm"
        placeholder="Observação (opcional)"
      />

      <Button type="submit" variant="secondary" className={`h-11 w-full ${buttonClassName}`}>
        <Icons.check aria-hidden="true" className="h-5 w-5" />
        Registrar movimentação
      </Button>
    </form>
  );
}
