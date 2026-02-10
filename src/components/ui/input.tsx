import * as React from "react";

import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...props }, ref) => {
    const inferredLabel =
      !props["aria-label"] &&
      !props["aria-labelledby"] &&
      typeof props.placeholder === "string" &&
      props.placeholder.trim().length > 0
        ? props.placeholder
        : undefined;

    return (
      <input
        ref={ref}
        aria-label={inferredLabel}
        className={cn(
          "h-11 w-full rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 text-sm text-[color:var(--color-fg)] shadow-sm placeholder:text-[color:var(--color-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/30 focus-visible:border-[color:var(--color-accent)]",
          className,
        )}
        {...props}
      />
    );
  },
);

Input.displayName = "Input";
