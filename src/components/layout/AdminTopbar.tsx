"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { signOut } from "@/app/auth/actions";
import { dashboardNavItems } from "@/components/layout/dashboard-nav";
import { Button } from "@/components/ui/button";
import { Icons } from "@/components/ui/icons";

interface AdminTopbarProps {
  tecnicoNome: string;
  isAdmin: boolean;
}

function resolveTitle(pathname: string) {
  const match = dashboardNavItems
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  return match?.label ?? "Painel";
}

function toggleDashboardCheckbox(id: string) {
  const el = document.getElementById(id) as HTMLInputElement | null;
  if (!el) {
    return;
  }
  el.checked = !el.checked;
}

export function AdminTopbar({ tecnicoNome, isAdmin }: AdminTopbarProps) {
  const pathname = usePathname();
  const title = resolveTitle(pathname);

  const today = new Date();
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(today);

  return (
    <header className="sticky top-0 z-20 border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)]/96 px-4 py-4 shadow-sm backdrop-blur sm:px-6 md:px-10">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => toggleDashboardCheckbox("dashboard-drawer")}
              className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)] shadow-sm transition hover:border-[color:var(--color-fg)] lg:hidden"
              title="Abrir menu"
              aria-label="Abrir menu"
            >
              <Icons.menu aria-hidden="true" className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => toggleDashboardCheckbox("dashboard-collapse")}
              className="hidden h-11 w-11 items-center justify-center rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] text-[color:var(--color-fg)] shadow-sm transition hover:border-[color:var(--color-fg)] lg:inline-flex"
              title="Recolher/expandir sidebar"
              aria-label="Recolher/expandir sidebar"
            >
              <Icons.sidebarCollapse aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[color:var(--color-muted)]">
              {formatted}
            </p>
            <p className="text-lg font-semibold text-[color:var(--color-fg)]">{title}</p>
          </div>
        </div>

        <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto lg:items-center">
          <Link
            href="/dashboard/perfil"
            className="flex items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)] transition hover:border-[color:var(--color-fg)] hover:text-[color:var(--color-fg)]"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Icons.user aria-hidden="true" className="h-4 w-4" />
              <span className="truncate">{tecnicoNome}</span>
            </span>
            <span className="inline-flex rounded-full border border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] px-2 py-0.5 text-[10px] font-semibold text-[color:var(--tone-success-fg)]">
              Ativo
            </span>
          </Link>

          {isAdmin ? (
            <span className="hidden self-center rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--color-muted)] lg:inline-flex">
              Admin
            </span>
          ) : null}

          <form action={signOut}>
            <Button variant="secondary" type="submit" className="w-full sm:w-auto">
              Sair
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
