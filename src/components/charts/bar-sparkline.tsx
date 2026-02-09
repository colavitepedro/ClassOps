import { cn } from "@/lib/utils";

export type BarSparklineDatum = {
  label: string;
  value: number;
  title?: string;
  tone?: "neutral" | "info" | "success" | "warning" | "danger";
};

export interface BarSparklineProps {
  data: BarSparklineDatum[];
  height?: number;
  max?: number;
  className?: string;
}

function toneClass(tone: BarSparklineDatum["tone"]) {
  switch (tone) {
    case "info":
      return "bg-sky-500/70";
    case "success":
      return "bg-emerald-500/70";
    case "warning":
      return "bg-amber-500/70";
    case "danger":
      return "bg-rose-500/70";
    default:
      return "bg-white/20";
  }
}

export function BarSparkline({ data, height = 72, max, className }: BarSparklineProps) {
  const safeMax = Math.max(
    1,
    max ?? data.reduce((acc, item) => Math.max(acc, Number(item.value) || 0), 0),
  );

  return (
    <div
      className={cn(
        "flex items-end gap-1 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-3",
        className,
      )}
      style={{ height }}
      role="img"
      aria-label="Gráfico de barras"
    >
      {data.map((item) => {
        const value = Number(item.value) || 0;
        const pct = Math.max(0, Math.min(1, value / safeMax));
        const barHeight = Math.max(2, Math.round((height - 24) * pct));

        return (
          <div key={item.label} className="flex min-w-0 flex-1 flex-col items-center gap-2">
            <div className="flex w-full flex-1 items-end">
              <div
                className={cn("w-full rounded-md", toneClass(item.tone))}
                style={{ height: barHeight }}
                title={item.title ?? `${item.label}: ${value}`}
                aria-label={item.title ?? `${item.label}: ${value}`}
              />
            </div>
            <span className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)]">
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
