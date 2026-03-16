"use client";

import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { type IconName, Icons } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type ItemType = "A" | "B" | "C";

const itemTypeCards: Array<{
  id: ItemType;
  label: string;
  subtitle: string;
  icon: IconName;
  panelClass: string;
  selectedClass: string;
}> = [
  {
    id: "A",
    label: "Equipamento",
    subtitle: "Patrimônio, modelo e fabricante",
    icon: "box",
    panelClass:
      "border-sky-500/35 bg-gradient-to-br from-sky-500/12 to-[color:var(--color-surface)] text-[color:var(--color-fg)]",
    selectedClass: "ring-2 ring-sky-400/40 border-sky-400/80",
  },
  {
    id: "B",
    label: "Reagente",
    subtitle: "Validade, risco e identificadores",
    icon: "flask",
    panelClass:
      "border-amber-500/35 bg-gradient-to-br from-amber-500/12 to-[color:var(--color-surface)] text-[color:var(--color-fg)]",
    selectedClass: "ring-2 ring-amber-400/40 border-amber-400/80",
  },
  {
    id: "C",
    label: "Consumível",
    subtitle: "Uso recorrente e descarte",
    icon: "check",
    panelClass:
      "border-emerald-500/35 bg-gradient-to-br from-emerald-500/12 to-[color:var(--color-surface)] text-[color:var(--color-fg)]",
    selectedClass: "ring-2 ring-emerald-400/40 border-emerald-400/80",
  },
];

interface CreateItemEstoqueFormProps {
  action: (formData: FormData) => void | Promise<void>;
  initialType?: ItemType;
  lockedType?: ItemType;
  labId: number;
  labLabel?: string | null;
  returnTo?: string;
}

export function CreateItemEstoqueForm({
  action,
  initialType = "A",
  lockedType,
  labId,
  labLabel,
  returnTo,
}: CreateItemEstoqueFormProps) {
  const resolvedInitialType = lockedType ?? initialType;
  const [itemType, setItemType] = useState<ItemType>(resolvedInitialType);

  useEffect(() => {
    setItemType(resolvedInitialType);
  }, [resolvedInitialType]);

  const selectedCard = itemTypeCards.find((card) => card.id === itemType) ?? itemTypeCards[0];
  const SelectedIcon = Icons[selectedCard.icon];

  const helperText = useMemo(() => {
    if (itemType === "A") {
      return "Você está registrando um equipamento. Número de patrimônio é obrigatório.";
    }

    if (itemType === "B") {
      return "Você está registrando um reagente. Data de validade é obrigatória.";
    }

    return "Você está registrando um consumível. Informe o tipo e se é descartável.";
  }, [itemType]);

  return (
    <form action={action} className="mt-4 space-y-4">
      <input type="hidden" name="tipo_controle" value={itemType} />
      <input type="hidden" name="id_lab" value={labId} />
      {returnTo ? <input type="hidden" name="return_to" value={returnTo} /> : null}

      <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] px-4 py-3 text-sm text-[color:var(--tone-info-fg)]">
        Laboratório vinculado: <strong className="font-semibold">{labLabel ?? `#${labId}`}</strong>
      </div>

      {lockedType ? (
        <div className={cn("rounded-[var(--radius-lg)] border p-4", selectedCard.panelClass)}>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] opacity-85">Tipo de item</p>
          <div className="mt-2 flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-current/30 bg-white/60">
              <SelectedIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold">{selectedCard.label}</p>
              <p className="text-xs opacity-80">{selectedCard.subtitle}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--color-muted)]">
            1) Tipo de item
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {itemTypeCards.map((item) => {
              const CardIcon = Icons[item.icon];

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setItemType(item.id)}
                  className={cn(
                    "rounded-[var(--radius-lg)] border px-3 py-3 text-left shadow-sm transition hover:-translate-y-0.5",
                    item.panelClass,
                    itemType === item.id ? item.selectedClass : "",
                  )}
                  aria-pressed={itemType === item.id}
                >
                  <div className="flex items-start gap-3">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-current/30 bg-white/60">
                      <CardIcon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{item.label}</p>
                      <p className="mt-1 text-xs opacity-80">{item.subtitle}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-4 py-3 text-sm text-[color:var(--color-fg)]">
        {helperText}
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[color:var(--color-muted)]">
          {lockedType ? "1) Dados básicos" : "2) Dados básicos"}
        </p>
        <Input name="nome_item" placeholder="Nome do item" required />
        <Input name="unidade_medida" placeholder="Unidade (ex.: un, ml, kg)" required />
      </div>

      {itemType === "A" ? (
        <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] p-3">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--tone-info-fg)]">
            {lockedType ? "2) Campos de equipamento" : "3) Campos de equipamento"}
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <Input name="num_patrimonio" placeholder="Número de patrimônio (obrigatório)" required />
            <Input name="modelo" placeholder="Modelo" />
            <Input name="fabricante" placeholder="Fabricante" />
            <Input name="status" placeholder="Status" />
            <Input name="data_compra" type="date" placeholder="Data de compra" />
          </div>
        </div>
      ) : null}

      {itemType === "B" ? (
        <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] p-3">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--tone-warning-fg)]">
            {lockedType ? "2) Campos de reagente" : "3) Campos de reagente"}
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <Input name="data_validade" type="date" placeholder="Validade (obrigatória)" required />
            <Input name="forma_fisica" placeholder="Forma física" />
            <Input name="risco" placeholder="Risco" />
            <Input name="ncm" placeholder="NCM" />
            <Input name="cas" placeholder="CAS" />
          </div>
        </div>
      ) : null}

      {itemType === "C" ? (
        <div className="rounded-[var(--radius-lg)] border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] p-3">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--tone-success-fg)]">
            {lockedType ? "2) Campos de consumível" : "3) Campos de consumível"}
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <Input name="tipo_consumivel" placeholder="Tipo de consumível" />
            <label className="inline-flex h-11 items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm">
              <input
                type="checkbox"
                name="descartavel"
                defaultChecked
                className="accent-[color:var(--color-accent)]"
              />
              Descartável
            </label>
          </div>
        </div>
      ) : null}

      <Button type="submit" className="w-full">
        <Icons.check aria-hidden="true" className="h-5 w-5" />
        {lockedType ? `Cadastrar ${selectedCard.label.toLowerCase()}` : "Criar item"}
      </Button>
    </form>
  );
}

