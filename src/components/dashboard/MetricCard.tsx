import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Emphasis = "success" | "danger" | "neutral" | "info" | "warning" | "violet";

const emphasisStyles: Record<
  Emphasis,
  {
    card: string;
    strip: string;
    badge: string;
    value: string;
    hint: string;
  }
> = {
  neutral: {
    card: "bg-[color:var(--color-surface)]",
    strip: "bg-[color:var(--color-border)]",
    badge:
      "border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-muted)]",
    value: "text-[color:var(--color-fg)]",
    hint: "text-[color:var(--color-muted)]",
  },
  success: {
    card:
      "border-emerald-500/35 bg-gradient-to-b from-emerald-500/12 to-[color:var(--color-surface)]",
    strip: "bg-gradient-to-r from-emerald-400 to-lime-300",
    badge:
      "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
    value: "text-[color:var(--color-fg)]",
    hint: "text-[color:var(--tone-success-fg)] opacity-80",
  },
  danger: {
    card:
      "border-rose-500/35 bg-gradient-to-b from-rose-500/12 to-[color:var(--color-surface)]",
    strip: "bg-gradient-to-r from-rose-400 to-orange-300",
    badge:
      "border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] text-[color:var(--tone-danger-fg)]",
    value: "text-[color:var(--color-fg)]",
    hint: "text-[color:var(--tone-danger-fg)] opacity-80",
  },
  info: {
    card:
      "border-sky-500/35 bg-gradient-to-b from-sky-500/12 to-[color:var(--color-surface)]",
    strip: "bg-gradient-to-r from-sky-400 to-cyan-300",
    badge:
      "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]",
    value: "text-[color:var(--color-fg)]",
    hint: "text-[color:var(--tone-info-fg)] opacity-80",
  },
  warning: {
    card:
      "border-amber-500/35 bg-gradient-to-b from-amber-500/12 to-[color:var(--color-surface)]",
    strip: "bg-gradient-to-r from-amber-400 to-orange-300",
    badge:
      "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
    value: "text-[color:var(--color-fg)]",
    hint: "text-[color:var(--tone-warning-fg)] opacity-85",
  },
  violet: {
    card:
      "border-violet-500/35 bg-gradient-to-b from-violet-500/12 to-[color:var(--color-surface)]",
    strip: "bg-gradient-to-r from-violet-400 to-indigo-300",
    badge:
      "border-[color:var(--tone-violet-border)] bg-[color:var(--tone-violet-bg)] text-[color:var(--tone-violet-fg)]",
    value: "text-[color:var(--color-fg)]",
    hint: "text-[color:var(--tone-violet-fg)] opacity-80",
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
    <Card className={cn("relative overflow-hidden p-6", style.card)}>
      <div className={cn("absolute inset-x-0 top-0 h-1.5", style.strip)} />
      <div className="flex items-start justify-between">
        <p className="text-sm text-[color:var(--color-muted)]">{title}</p>
        <span
          className={cn(
            "rounded-full border px-3 py-1 text-[10px] uppercase tracking-[0.22em]",
            style.badge,
          )}
        >
          tempo real
        </span>
      </div>
      <div className={cn("mt-6 text-3xl font-semibold", style.value)}>{value}</div>
      <p className={cn("mt-2 text-sm", style.hint)}>{hint}</p>
    </Card>
  );
}
