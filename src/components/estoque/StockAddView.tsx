import Link from "next/link";

import { createItemEstoque } from "@/app/dashboard/estoque/actions";
import { CrudPageHeader } from "@/components/crud/CrudPageHeader";
import { FeedbackBanner } from "@/components/crud/FeedbackBanner";
import { CreateItemEstoqueForm } from "@/components/estoque/CreateItemEstoqueForm";
import { Card } from "@/components/ui/card";
import { type IconName, Icons } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

type ItemType = "A" | "B" | "C";

interface StockAddViewProps {
  itemType: ItemType;
  labId: number;
  labLabel?: string | null;
  feedback?: {
    error?: string;
    message?: string;
  };
  backHref?: string;
  returnTo?: string;
}

const typeConfig: Record<
  ItemType,
  {
    label: string;
    subtitle: string;
    route: string;
    icon: IconName;
    panelClass: string;
    hintClass: string;
    hints: string[];
  }
> = {
  A: {
    label: "Equipamento",
    subtitle: "Cadastro patrimonial para bens duráveis.",
    route: "/dashboard/estoque/adicionar/equipamento",
    icon: "box",
    panelClass:
      "border-sky-500/35 bg-gradient-to-br from-sky-500/12 to-[color:var(--color-surface)]",
    hintClass:
      "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]",
    hints: [
      "Informe número de patrimônio para rastreabilidade.",
      "Use status e fabricante para facilitar manutenção.",
      "Equipamentos não participam de saldo de entrada/saída.",
    ],
  },
  B: {
    label: "Reagente",
    subtitle: "Controle químico com validade e risco.",
    route: "/dashboard/estoque/adicionar/reagente",
    icon: "flask",
    panelClass:
      "border-amber-500/35 bg-gradient-to-br from-amber-500/12 to-[color:var(--color-surface)]",
    hintClass:
      "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
    hints: [
      "A validade é obrigatória para conformidade de uso.",
      "Preencha forma física e risco para segurança operacional.",
      "Utilize NCM e CAS para padronização técnica.",
    ],
  },
  C: {
    label: "Consumível",
    subtitle: "Itens de uso recorrente com descarte controlado.",
    route: "/dashboard/estoque/adicionar/consumivel",
    icon: "check",
    panelClass:
      "border-emerald-500/35 bg-gradient-to-br from-emerald-500/12 to-[color:var(--color-surface)]",
    hintClass:
      "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
    hints: [
      "Defina se o item é descartável no momento do cadastro.",
      "Padronize unidades de medida para evitar ajustes frequentes.",
      "Consulte saldo zero periodicamente para reposição.",
    ],
  },
};

const orderedTypes: ItemType[] = ["A", "B", "C"];

export function StockAddView({
  itemType,
  labId,
  labLabel,
  feedback,
  backHref = "/dashboard/estoque",
  returnTo,
}: StockAddViewProps) {
  const config = typeConfig[itemType];
  const TypeIcon = Icons[config.icon];

  return (
    <div className="space-y-6">
      <CrudPageHeader
        title={`Adicionar ${config.label}`}
        description="Cadastro isolado por categoria para reduzir erros e acelerar o fluxo operacional."
        backHref={backHref}
        backLabel="Voltar ao estoque"
      />
      <FeedbackBanner error={feedback?.error} message={feedback?.message} />

      <div className="grid gap-6 xl:grid-cols-[1.4fr_0.9fr]">
        <Card className="p-5 sm:p-6">
          <div className={cn("rounded-[var(--radius-lg)] border p-4", config.panelClass)}>
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)]">
                <TypeIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[color:var(--color-fg)]">{config.label}</h2>
                <p className="mt-1 text-sm text-[color:var(--color-muted)]">{config.subtitle}</p>
              </div>
            </div>
          </div>

          <CreateItemEstoqueForm
            action={createItemEstoque}
            lockedType={itemType}
            labId={labId}
            labLabel={labLabel}
            returnTo={returnTo ?? config.route}
          />
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
              Outros cadastros
            </h3>
            <div className="mt-3 space-y-2">
              {orderedTypes.map((typeKey) => {
                const typeData = typeConfig[typeKey];
                const ActiveIcon = Icons[typeData.icon];
                const active = typeKey === itemType;

                return (
                  <Link
                    key={typeKey}
                    href={`${typeData.route}?lab=${labId}`}
                    className={cn(
                      "flex items-center gap-2 rounded-[var(--radius-lg)] border px-3 py-2 text-sm transition",
                      active
                        ? "border-[color:var(--color-accent)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-accent)]"
                        : "border-[color:var(--color-border)] text-[color:var(--color-fg)] hover:border-[color:var(--color-accent)]/40 hover:bg-[color:var(--color-surface-muted)]",
                    )}
                  >
                    <ActiveIcon className="h-4 w-4" aria-hidden="true" />
                    {typeData.label}
                  </Link>
                );
              })}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
              Boas práticas
            </h3>
            <div className="mt-3 space-y-2">
              {config.hints.map((hint) => (
                <p
                  key={hint}
                  className={cn(
                    "rounded-[var(--radius-lg)] border px-3 py-2 text-sm",
                    config.hintClass,
                  )}
                >
                  {hint}
                </p>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
              Próximos passos
            </h3>
            <div className="mt-3 space-y-2 text-sm">
              <Link
                href={backHref}
                className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] px-3 py-2 text-[color:var(--color-fg)] transition hover:bg-[color:var(--color-surface-muted)]"
              >
                <Icons.chart className="h-4 w-4" aria-hidden="true" />
                Registrar movimentação
              </Link>
              <Link
                href={returnTo ?? backHref}
                className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] px-3 py-2 text-[color:var(--color-fg)] transition hover:bg-[color:var(--color-surface-muted)]"
              >
                <Icons.search className="h-4 w-4" aria-hidden="true" />
                Consultar estoque completo
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
