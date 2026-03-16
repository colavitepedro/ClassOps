import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Emphasis = "success" | "danger" | "neutral" | "info" | "warning" | "violet";

const emphasisStyles: Record<
  Emphasis,
  {
    card: string;
    marker: string;
    value: string;
    hint: string;
  }
> = {
  neutral: {
    card: "border-[color:var(--color-border)] bg-[color:var(--color-surface)]",
    marker: "bg-[color:var(--color-border)]",
    value: "text-[color:var(--color-fg)]",
    hint: "text-[color:var(--color-muted)]",
  },
  success: {
    card: "border-[color:var(--tone-success-border)] bg-[color:var(--color-surface)]",
    marker: "bg-[color:var(--tone-success-fg)]",
    value: "text-[color:var(--color-fg)]",
    hint: "text-[color:var(--color-muted)]",
  },
  danger: {
    card: "border-[color:var(--tone-danger-border)] bg-[color:var(--color-surface)]",
    marker: "bg-[color:var(--tone-danger-fg)]",
    value: "text-[color:var(--color-fg)]",
    hint: "text-[color:var(--color-muted)]",
  },
  info: {
    card: "border-[color:var(--tone-info-border)] bg-[color:var(--color-surface)]",
    marker: "bg-[color:var(--tone-info-fg)]",
    value: "text-[color:var(--color-fg)]",
    hint: "text-[color:var(--color-muted)]",
  },
  warning: {
    card: "border-[color:var(--tone-warning-border)] bg-[color:var(--color-surface)]",
    marker: "bg-[color:var(--tone-warning-fg)]",
    value: "text-[color:var(--color-fg)]",
    hint: "text-[color:var(--color-muted)]",
  },
  violet: {
    card: "border-[color:var(--tone-violet-border)] bg-[color:var(--color-surface)]",
    marker: "bg-[color:var(--tone-violet-fg)]",
    value: "text-[color:var(--color-fg)]",
    hint: "text-[color:var(--color-muted)]",
  },
};

interface MetricCardProps {
  title: string;
  value: string;
  hint: string;
  emphasis?: Emphasis;
}

export function MetricCard({
  title,
  value,
  hint,
  emphasis = "neutral",
}: MetricCardProps) {
  const style = emphasisStyles[emphasis];

  return (
    <Card className={cn("relative overflow-hidden p-5 sm:p-6", style.card)}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-3">
          <span className={cn("block h-1.5 w-10 rounded-full", style.marker)} />
          <p className="text-sm text-[color:var(--color-muted)]">{title}</p>
        </div>
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
          Atual
        </span>
      </div>
      <div className={cn("mt-5 text-3xl font-semibold", style.value)}>{value}</div>
      <p className={cn("mt-2 text-sm", style.hint)}>{hint}</p>
    </Card>
  );
}
