"use client";

import * as React from "react";

import { Icons } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export type AppTheme = "dark" | "light";

const THEME_COOKIE_KEY = "classops_theme";
const THEME_MAX_AGE = 60 * 60 * 24 * 365; 

function writeThemeCookie(theme: AppTheme) {
  document.cookie = `${THEME_COOKIE_KEY}=${theme}; Path=/; Max-Age=${THEME_MAX_AGE}; SameSite=Lax`;
}

function applyTheme(theme: AppTheme) {
  document.documentElement.dataset.theme = theme;
  writeThemeCookie(theme);
}

export interface ThemeToggleProps {
  initialTheme: AppTheme;
  className?: string;
}

export function ThemeToggle({ initialTheme, className }: ThemeToggleProps) {
  const [theme, setTheme] = React.useState<AppTheme>(initialTheme);

  React.useEffect(() => {
    const docTheme = document.documentElement.dataset.theme;
    if (docTheme === "dark" || docTheme === "light") {
      setTheme(docTheme);
      return;
    }

    applyTheme(initialTheme);
  }, [initialTheme]);

  return (
    <div className={cn("space-y-2", className)}>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
        Aparência
      </p>
      <div
        role="group"
        aria-label="Selecionar tema"
        className="grid grid-cols-2 gap-2 rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-2"
      >
        <button
          type="button"
          onClick={() => {
            setTheme("dark");
            applyTheme("dark");
          }}
          className={cn(
            "inline-flex h-11 items-center justify-center gap-2 rounded-[var(--radius-lg)] border px-4 text-xs font-semibold uppercase tracking-[0.14em] transition",
            theme === "dark"
              ? "border-transparent bg-[color:var(--color-accent)] text-white shadow-sm"
              : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-muted)] hover:text-[color:var(--color-fg)]",
          )}
          aria-pressed={theme === "dark"}
        >
          <Icons.moon aria-hidden="true" className="h-4 w-4" />
          Dark
        </button>
        <button
          type="button"
          onClick={() => {
            setTheme("light");
            applyTheme("light");
          }}
          className={cn(
            "inline-flex h-11 items-center justify-center gap-2 rounded-[var(--radius-lg)] border px-4 text-xs font-semibold uppercase tracking-[0.14em] transition",
            theme === "light"
              ? "border-transparent bg-[color:var(--color-accent)] text-white shadow-sm"
              : "border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-muted)] hover:text-[color:var(--color-fg)]",
          )}
          aria-pressed={theme === "light"}
        >
          <Icons.sun aria-hidden="true" className="h-4 w-4" />
          Light
        </button>
      </div>
      <p className="text-xs text-[color:var(--color-muted)]">
        A preferência fica salva neste dispositivo.
      </p>
    </div>
  );
}

