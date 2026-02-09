import { Card } from "@/components/ui/card";

const actions = [
  {
    title: "Abrir novo ciclo letivo",
    description: "Defina calendários, turmas e grades em minutos.",
  },
  {
    title: "Registrar movimentação de estoque",
    description: "Acompanhe entradas, saídas e níveis críticos.",
  },
  {
    title: "Onboarding de usuários",
    description: "Convide docentes, equipes e gestores com segurança.",
  },
];

export function QuickActionCard() {
  return (
    <Card className="p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-[color:var(--color-fg)]">
          Ações rápidas
        </h2>
        <span className="rounded-full border border-[color:var(--color-border)] px-3 py-1 text-xs uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
          Fluxo
        </span>
      </div>
      <div className="mt-6 space-y-4">
        {actions.map((action) => (
          <div
            key={action.title}
            className="rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] p-4"
          >
            <p className="text-sm font-semibold text-[color:var(--color-fg)]">
              {action.title}
            </p>
            <p className="mt-2 text-sm text-[color:var(--color-muted)]">
              {action.description}
            </p>
          </div>
        ))}
      </div>
    </Card>
  );
}
