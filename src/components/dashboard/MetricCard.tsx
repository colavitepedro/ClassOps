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
    card: "border-slate-200",
    strip: "bg-slate-300",
    badge: "border-slate-200 bg-slate-50 text-slate-600",
    value: "text-slate-950",
    hint: "text-slate-600",
  },
  success: {
    card: "border-emerald-200 bg-gradient-to-b from-emerald-50/70 to-white",
    strip: "bg-gradient-to-r from-emerald-500 to-lime-500",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-700",
    value: "text-emerald-700",
    hint: "text-emerald-700",
  },
  danger: {
    card: "border-rose-200 bg-gradient-to-b from-rose-50/70 to-white",
    strip: "bg-gradient-to-r from-rose-500 to-orange-500",
    badge: "border-rose-200 bg-rose-50 text-rose-700",
    value: "text-rose-700",
    hint: "text-rose-700",
  },
  info: {
    card: "border-sky-200 bg-gradient-to-b from-sky-50/70 to-white",
    strip: "bg-gradient-to-r from-sky-500 to-cyan-500",
    badge: "border-sky-200 bg-sky-50 text-sky-700",
    value: "text-sky-700",
    hint: "text-sky-700",
  },
  warning: {
    card: "border-amber-200 bg-gradient-to-b from-amber-50/70 to-white",
    strip: "bg-gradient-to-r from-amber-500 to-orange-500",
    badge: "border-amber-200 bg-amber-50 text-amber-700",
    value: "text-amber-700",
    hint: "text-amber-700",
  },
  violet: {
    card: "border-violet-200 bg-gradient-to-b from-violet-50/70 to-white",
    strip: "bg-gradient-to-r from-violet-500 to-indigo-500",
    badge: "border-violet-200 bg-violet-50 text-violet-700",
    value: "text-violet-700",
    hint: "text-violet-700",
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
