"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { dashboardNavItems } from "@/components/layout/dashboard-nav";
import { Icons } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

interface AdminSidebarProps {
  tecnicoNome: string;
  isAdmin: boolean;
}

function closeMobileDrawer() {
  if (typeof window === "undefined") {
    return;
  }

  // Only close on mobile/tablet.
  if (window.matchMedia("(min-width: 1024px)").matches) {
    return;
  }

  const toggle = document.getElementById("dashboard-drawer") as HTMLInputElement | null;
  if (toggle) {
    toggle.checked = false;
  }
}

export function AdminSidebar({ tecnicoNome, isAdmin }: AdminSidebarProps) {
  const pathname = usePathname();
  const navItems = isAdmin
    ? dashboardNavItems
    : dashboardNavItems.filter((item) =>
        [
          "/dashboard",
          "/dashboard/laboratorios",
          "/dashboard/aulas",
          "/dashboard/estoque",
          "/dashboard/perfil",
        ].includes(item.href),
      );

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 flex w-72 -translate-x-full flex-col border-r border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-5 py-6 shadow-[0_20px_50px_rgba(0,0,0,0.18)] transition-[transform,width,padding] duration-200 ease-out",
        "peer-checked/drawer:translate-x-0 lg:translate-x-0 lg:w-72 lg:px-6",
        "lg:peer-checked/collapse:w-20 lg:peer-checked/collapse:px-3",
        "lg:peer-checked/collapse:[&_.sidebar-label]:hidden lg:peer-checked/collapse:[&_.sidebar-tag]:hidden lg:peer-checked/collapse:[&_.sidebar-brand-text]:hidden lg:peer-checked/collapse:[&_.sidebar-user-text]:hidden",
        "lg:peer-checked/collapse:[&_.sidebar-nav-item]:justify-center lg:peer-checked/collapse:[&_.sidebar-nav-item]:px-3",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)]">
            <Image src="/classops_icon.svg" alt="ClassOps" width={22} height={22} />
          </div>
          <div className="sidebar-brand-text">
            <p className="text-xs uppercase tracking-[0.34em] text-[color:var(--color-muted)]">ClassOps</p>
            <h2 className="mt-1 text-xl font-semibold text-[color:var(--color-fg)]">Painel</h2>
          </div>
        </div>
      </div>

      <nav className="mt-8 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
        {navItems.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = Icons[item.icon];

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={closeMobileDrawer}
              title={item.label}
              className={cn(
                "sidebar-nav-item group flex items-center justify-between rounded-[var(--radius-lg)] border px-4 py-3 text-sm font-medium transition",
                active
                  ? "border-[color:var(--color-accent)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-accent)]"
                  : "border-transparent text-[color:var(--color-fg)] hover:border-[color:var(--color-border)] hover:bg-[color:var(--color-surface-muted)]",
              )}
            >
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded-full border bg-[color:var(--color-surface)]",
                    active
                      ? "border-[color:var(--color-accent)]/40 text-[color:var(--color-accent)]"
                      : "border-[color:var(--color-border)] text-[color:var(--color-muted)] group-hover:text-[color:var(--color-fg)]",
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="sidebar-label">{item.label}</span>
              </div>
              <span className="sidebar-tag rounded-full border border-[color:var(--color-border)] px-2 py-0.5 text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-muted)]">
                {item.tag}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-user-text rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] p-4 text-sm">
        <p className="text-[color:var(--color-fg)]">Usuário: {tecnicoNome}</p>
        <p className="mt-2 text-xs text-[color:var(--color-muted)]">
          Acesso ativo para gerenciamento completo.
        </p>
      </div>
    </aside>
  );
}
