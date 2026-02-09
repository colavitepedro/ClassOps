import { cn } from "@/lib/utils";

export type AreaSparklineDatum = {
  value: number;
  title?: string;
};

export interface AreaSparklineProps {
  data: AreaSparklineDatum[];
  height?: number;
  className?: string;
  strokeClassName?: string;
  fillClassName?: string;
  ariaLabel?: string;
}

function buildLinePath(values: number[], width: number, height: number) {
  if (values.length === 0) {
    return "";
  }

  const max = Math.max(1, ...values);
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const padY = 3;
  const usableHeight = Math.max(1, safeHeight - padY * 2);
  const step = values.length > 1 ? safeWidth / (values.length - 1) : 0;

  return values
    .map((raw, idx) => {
      const value = Number(raw) || 0;
      const pct = Math.max(0, Math.min(1, value / max));
      const x = idx * step;
      const y = safeHeight - padY - pct * usableHeight;
      return `${idx === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
}

export function AreaSparkline({
  data,
  height = 96,
  className,
  strokeClassName = "text-[color:var(--tone-info-fg)]",
  fillClassName = "text-[color:var(--tone-info-bg)]",
  ariaLabel = "Gráfico de área",
}: AreaSparklineProps) {
  const width = 120;
  const svgHeight = 40;
  const values = data.map((item) => Number(item.value) || 0);
  const line = buildLinePath(values, width, svgHeight);
  const area = line ? `${line} L${width},${svgHeight} L0,${svgHeight} Z` : "";

  return (
    <div
      className={cn(
        "rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-3",
        className,
      )}
      style={{ height }}
      role="img"
      aria-label={ariaLabel}
    >
      <svg viewBox={`0 0 ${width} ${svgHeight}`} className="h-full w-full">
        {area ? <path d={area} className={cn("fill-current", fillClassName)} /> : null}
        {line ? (
          <path
            d={line}
            className={cn("fill-none stroke-current", strokeClassName)}
            strokeWidth={2.2}
          />
        ) : null}
      </svg>
    </div>
  );
}
