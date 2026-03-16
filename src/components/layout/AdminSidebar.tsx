"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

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
    title: "Acadêmico",
    hrefs: [
      "/dashboard/cursos",
      "/dashboard/disciplinas",
      "/dashboard/turmas",
      "/dashboard/aulas",
    ],
  },
  {
    title: "Estoque e laboratórios",
    hrefs: ["/dashboard/estoque", "/dashboard/laboratorios"],
  },
  {
    title: "Pessoas",
    hrefs: ["/dashboard/professores", "/dashboard/tecnicos"],
  },
  { title: "Conta", hrefs: ["/dashboard/perfil"] },
] as const;

const stockSubItems = [
  {
    key: "overview",
    label: "Visão geral",
    href: "/dashboard/estoque?tab=overview",
    icon: "chart",
  },
  {
    key: "movements",
    label: "Últimas movimentações",
    href: "/dashboard/estoque?tab=movements",
    icon: "filter",
  },
  {
    key: "balances",
    label: "Consultar saldos",
    href: "/dashboard/estoque?tab=balances",
    icon: "search",
  },
  {
    key: "add-consumivel",
    label: "Cadastrar consumível",
    href: "/dashboard/estoque/adicionar/consumivel",
    icon: "check",
  },
  {
    key: "add-reagente",
    label: "Cadastrar reagente",
    href: "/dashboard/estoque/adicionar/reagente",
    icon: "flask",
  },
  {
    key: "add-equipamento",
    label: "Cadastrar equipamento",
    href: "/dashboard/estoque/adicionar/equipamento",
    icon: "box",
  },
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
  const searchParams = useSearchParams();

  const navItems = isAdmin
    ? dashboardNavItems
    : dashboardNavItems.filter((item) => item.href !== "/dashboard/tecnicos");
  const sections = buildSections(navItems);
  const activeHref =
    navItems
      .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;

  const isStockRoute =
    pathname === "/dashboard/estoque" || pathname.startsWith("/dashboard/estoque/");
  const [stockOpen, setStockOpen] = useState(isStockRoute);

  useEffect(() => {
    setStockOpen(isStockRoute);
  }, [isStockRoute]);

  const stockTab = searchParams.get("tab");
  const movFocus = searchParams.get("mov_focus") === "1";
  const hasMovFilters = [
    "mov_q",
    "mov_tipo",
    "mov_lab",
    "mov_item",
    "mov_aula",
    "mov_inicio",
    "mov_fim",
  ].some((param) => searchParams.get(param)?.trim().length);

  let stockActiveKey: (typeof stockSubItems)[number]["key"] | null = null;
  if (pathname.startsWith("/dashboard/estoque/consulta") || stockTab === "balances") {
    stockActiveKey = "balances";
  } else if (pathname === "/dashboard/estoque/adicionar/equipamento") {
    stockActiveKey = "add-equipamento";
  } else if (pathname === "/dashboard/estoque/adicionar/reagente") {
    stockActiveKey = "add-reagente";
  } else if (pathname === "/dashboard/estoque/adicionar/consumivel") {
    stockActiveKey = "add-consumivel";
  } else if (pathname === "/dashboard/estoque" && (stockTab === "movements" || movFocus || hasMovFilters)) {
    stockActiveKey = "movements";
  } else if (pathname === "/dashboard/estoque") {
    stockActiveKey = "overview";
  }

  return (
    <aside
      aria-label="Menu do painel"
      className={cn(
        "fixed inset-y-0 left-0 z-40 flex w-72 -translate-x-full flex-col border-r border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-5 py-6 shadow-[0_20px_50px_rgba(0,0,0,0.18)] transition-[transform,width,padding] duration-200 ease-out",
        "peer-checked/drawer:translate-x-0 lg:translate-x-0 lg:w-72 lg:px-6",
        "lg:peer-checked/collapse:w-20 lg:peer-checked/collapse:px-3",
        "lg:peer-checked/collapse:[&_.sidebar-label]:hidden lg:peer-checked/collapse:[&_.sidebar-brand-text]:hidden lg:peer-checked/collapse:[&_.sidebar-section-title]:hidden",
        "lg:peer-checked/collapse:[&_.sidebar-stock-sub]:hidden lg:peer-checked/collapse:[&_.sidebar-stock-arrow]:hidden",
        "lg:peer-checked/collapse:[&_.sidebar-nav-item]:justify-center lg:peer-checked/collapse:[&_.sidebar-nav-item]:px-3",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="sidebar-brand-text">
          <p className="text-xs uppercase tracking-[0.34em] text-[color:var(--color-muted)]">ClassOps</p>
          <h2 className="mt-1 text-xl font-semibold text-[color:var(--color-fg)]">Painel</h2>
        </div>
      </div>

      <nav
        aria-label="Navegação principal"
        className="mt-7 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1"
      >
        {sections.map((section) => (
          <section
            key={section.title}
            className="space-y-2.5 border-b border-[color:var(--color-border)]/60 pb-4 last:border-b-0"
          >
            <p className="sidebar-section-title px-2 text-[10px] uppercase tracking-[0.24em] text-[color:var(--color-muted)]">
              {section.title}
            </p>

            {section.items.map((item) => {
              if (item.href === "/dashboard/estoque") {
                const active = isStockRoute;

                return (
                  <div key={item.href} className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <Link
                        href="/dashboard/estoque?tab=overview"
                        onClick={closeMobileDrawer}
                        title="Estoque"
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "sidebar-nav-item group flex min-w-0 flex-1 items-center gap-3 rounded-[var(--radius-lg)] border px-4 py-3.5 text-sm font-medium transition",
                          active
                            ? "border-[color:var(--color-accent)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-accent)]"
                            : "border-transparent text-[color:var(--color-fg)] hover:border-[color:var(--color-border)] hover:bg-[color:var(--color-surface-muted)]",
                        )}
                      >
                        <span
                          className={cn(
                            "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-[color:var(--color-surface)]",
                            active
                              ? "border-[color:var(--color-accent)]/40 text-[color:var(--color-accent)]"
                              : "border-[color:var(--color-border)] text-[color:var(--color-muted)] group-hover:text-[color:var(--color-fg)]",
                          )}
                        >
                          <Icons.box className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="sidebar-label truncate">Estoque</span>
                      </Link>
                      <button
                        type="button"
                        title={stockOpen ? "Recolher atalhos de estoque" : "Expandir atalhos de estoque"}
                        aria-label={stockOpen ? "Recolher atalhos de estoque" : "Expandir atalhos de estoque"}
                        onClick={() => setStockOpen((current) => !current)}
                        aria-expanded={stockOpen}
                        className={cn(
                          "sidebar-stock-arrow inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-lg)] border transition",
                          active || stockOpen
                            ? "border-[color:var(--color-accent)]/30 bg-[color:var(--color-surface-muted)] text-[color:var(--color-accent)]"
                            : "border-[color:var(--color-border)] text-[color:var(--color-muted)] hover:bg-[color:var(--color-surface-muted)] hover:text-[color:var(--color-fg)]",
                        )}
                      >
                        <span
                          className={cn(
                            "text-sm transition",
                            stockOpen ? "rotate-90" : "",
                          )}
                          aria-hidden="true"
                        >
                          {">"}
                        </span>
                      </button>
                    </div>

                    {stockOpen ? (
                      <div className="sidebar-stock-sub ml-5 space-y-1.5 border-l border-[color:var(--color-border)] pl-4">
                        {stockSubItems.map((subItem) => {
                          const subActive = stockActiveKey === subItem.key;
                          const SubIcon = Icons[subItem.icon];

                          return (
                            <Link
                              key={subItem.key}
                              href={subItem.href}
                              onClick={closeMobileDrawer}
                              className={cn(
                                "flex items-center gap-2.5 rounded-[var(--radius-lg)] border px-3.5 py-2.5 text-sm font-medium transition",
                                subActive
                                  ? "border-[color:var(--color-accent)]/40 bg-[color:var(--color-surface-muted)] text-[color:var(--color-accent)]"
                                  : "border-transparent text-[color:var(--color-muted)] hover:border-[color:var(--color-border)] hover:bg-[color:var(--color-surface-muted)] hover:text-[color:var(--color-fg)]",
                              )}
                            >
                              <SubIcon className="h-4 w-4" aria-hidden="true" />
                              <span className="truncate">{subItem.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                );
              }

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
                    "sidebar-nav-item group flex items-center gap-3 rounded-[var(--radius-lg)] border px-4 py-3.5 text-sm font-medium transition",
                    active
                      ? "border-[color:var(--color-accent)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-accent)]"
                      : "border-transparent text-[color:var(--color-fg)] hover:border-[color:var(--color-border)] hover:bg-[color:var(--color-surface-muted)]",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border bg-[color:var(--color-surface)]",
                      active
                        ? "border-[color:var(--color-accent)]/40 text-[color:var(--color-accent)]"
                        : "border-[color:var(--color-border)] text-[color:var(--color-muted)] group-hover:text-[color:var(--color-fg)]",
                    )}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="sidebar-label truncate">{item.label}</span>
                </Link>
              );
            })}
          </section>
        ))}
      </nav>
    </aside>
  );
}
