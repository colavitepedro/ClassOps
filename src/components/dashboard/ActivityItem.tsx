import { cn } from "@/lib/utils";

type ActivityTone = "neutral" | "future" | "past";

interface ActivityItemProps {
  title: string;
  meta: string;
  tone?: ActivityTone;
  badgeLabel?: string;
}

const toneStyles: Record<
  ActivityTone,
  {
    wrapper: string;
    dot: string;
    badge: string;
  }
> = {
  neutral: {
    wrapper:
      "border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)]/40",
    dot: "bg-slate-400",
    badge: "border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-muted)]",
  },
  future: {
    wrapper:
      "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)]",
    dot: "bg-sky-400",
    badge:
      "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]",
  },
  past: {
    wrapper:
      "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)]",
    dot: "bg-amber-300",
    badge:
      "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
  },
};

export function ActivityItem({
  title,
  meta,
  tone = "neutral",
  badgeLabel = "Registro",
}: ActivityItemProps) {
  const style = toneStyles[tone];

  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 rounded-[var(--radius-lg)] border px-4 py-3",
        style.wrapper,
      )}
    >
      <div className="flex items-start gap-2.5">
        <span className={cn("mt-1 h-2.5 w-2.5 rounded-full", style.dot)} />
        <div>
          <p className="text-sm font-medium text-[color:var(--color-fg)]">
            {title}
          </p>
          <p className="mt-1 text-xs text-[color:var(--color-muted)]">{meta}</p>
        </div>
      </div>
      <span
        className={cn(
          "rounded-full border px-3 py-1 text-[10px] uppercase tracking-[0.2em]",
          style.badge,
        )}
      >
        {badgeLabel}
      </span>
    </div>
  );
}
