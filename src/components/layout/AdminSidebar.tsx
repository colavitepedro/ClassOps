"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  dashboardNavItems,
  type DashboardNavItem,
} from "@/components/layout/dashboard-nav";
import { Icons } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

interface AdminSidebarProps {
  isAdmin: boolean;
}

const sectionDefs = [
  { title: "Principal", hrefs: ["/dashboard"] },
  {
    title: "Academico",
    hrefs: [
      "/dashboard/cursos",
      "/dashboard/disciplinas",
      "/dashboard/turmas",
      "/dashboard/aulas",
    ],
  },
  {
    title: "Estoque e Labs",
    hrefs: ["/dashboard/estoque", "/dashboard/laboratorios"],
  },
  {
    title: "Pessoas",
    hrefs: ["/dashboard/professores", "/dashboard/tecnicos"],
  },
  { title: "Conta", hrefs: ["/dashboard/perfil"] },
] as const;

function buildSections(navItems: readonly DashboardNavItem[]) {
  return sectionDefs
    .map((section) => ({
      title: section.title,
      items: section.hrefs
        .map((href) => navItems.find((item) => item.href === href))
        .filter(Boolean) as DashboardNavItem[],
    }))
    .filter((section) => section.items.length > 0);
}

function closeMobileDrawer() {
  if (typeof window === "undefined") {
    return;
  }

  if (window.matchMedia("(min-width: 1024px)").matches) {
    return;
  }

  const toggle = document.getElementById("dashboard-drawer") as HTMLInputElement | null;
  if (toggle) {
    toggle.checked = false;
  }
}

export function AdminSidebar({ isAdmin }: AdminSidebarProps) {
  const pathname = usePathname();
  const navItems = isAdmin
    ? dashboardNavItems
    : dashboardNavItems.filter((item) => item.href !== "/dashboard/tecnicos");
  const sections = buildSections(navItems);
  const activeHref =
    navItems
      .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;

  return (
    <aside
      aria-label="Menu do painel"
      className={cn(
        "fixed inset-y-0 left-0 z-40 flex w-72 -translate-x-full flex-col border-r border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-5 py-6 shadow-[0_20px_50px_rgba(0,0,0,0.18)] transition-[transform,width,padding] duration-200 ease-out",
        "peer-checked/drawer:translate-x-0 lg:translate-x-0 lg:w-72 lg:px-6",
        "lg:peer-checked/collapse:w-20 lg:peer-checked/collapse:px-3",
        "lg:peer-checked/collapse:[&_.sidebar-label]:hidden lg:peer-checked/collapse:[&_.sidebar-tag]:hidden lg:peer-checked/collapse:[&_.sidebar-brand-text]:hidden lg:peer-checked/collapse:[&_.sidebar-section-title]:hidden",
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

      <nav
        aria-label="Navegacao principal"
        className="mt-8 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1"
      >
        {sections.map((section) => (
          <section
            key={section.title}
            className="space-y-2 border-b border-[color:var(--color-border)]/60 pb-3 last:border-b-0"
          >
            <p className="sidebar-section-title px-2 text-[10px] uppercase tracking-[0.24em] text-[color:var(--color-muted)]">
              {section.title}
            </p>
            {section.items.map((item) => {
              const active = item.href === activeHref;
              const Icon = Icons[item.icon];

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMobileDrawer}
                  title={item.label}
                  aria-current={active ? "page" : undefined}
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
          </section>
        ))}
      </nav>
    </aside>
  );
}
