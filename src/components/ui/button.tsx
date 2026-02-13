import * as React from "react";

import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const baseStyles =
  "inline-flex items-center justify-center gap-2 rounded-[var(--radius-lg)] border text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--color-bg)] disabled:pointer-events-none disabled:opacity-60";

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "border-transparent bg-[color:var(--color-accent)] text-white shadow-[0_6px_14px_rgba(37,99,235,0.24)] hover:bg-[color:var(--color-accent-hover)] hover:shadow-[0_10px_20px_rgba(37,99,235,0.3)] active:shadow-[0_6px_12px_rgba(37,99,235,0.22)]",
  secondary:
    "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)] shadow-sm hover:border-[color:var(--tone-info-border)] hover:bg-[color:var(--color-surface-muted)]",
  ghost:
    "border-transparent bg-transparent text-[color:var(--color-fg)] hover:bg-[color:var(--color-surface-muted)] hover:text-[color:var(--color-accent)]",
  danger:
    "border-transparent bg-[color:var(--color-danger)] text-white shadow-[0_6px_14px_rgba(226,60,60,0.22)] hover:bg-[color:var(--color-danger-hover)] hover:shadow-[0_10px_20px_rgba(226,60,60,0.28)] active:shadow-[0_6px_12px_rgba(226,60,60,0.2)]",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-xs",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-base",
};

export function buttonClassName({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  return cn(baseStyles, variantStyles[variant], sizeStyles[size], className);
}

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => (
    <button
      ref={ref}
      className={buttonClassName({ variant, size, className })}
      {...props}
    />
  ),
);

Button.displayName = "Button";
