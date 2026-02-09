import Image from "next/image";
import Link from "next/link";

import { dashboardNavItems } from "@/components/layout/dashboard-nav";

interface AdminSidebarProps {
  tecnicoNome: string;
}

export function AdminSidebar({ tecnicoNome }: AdminSidebarProps) {
  const initials = tecnicoNome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((chunk) => chunk[0]?.toUpperCase())
    .join("");

  return (
    <aside className="hidden w-72 flex-col border-r border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-6 py-8 shadow-[0_20px_50px_rgba(0,0,0,0.1)] lg:flex">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)]">
            <Image src="/classops_icon.svg" alt="ClassOps" width={22} height={22} />
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.34em] text-[color:var(--color-muted)]">ClassOps</p>
            <h2 className="mt-1 text-xl font-semibold text-[color:var(--color-fg)]">Painel</h2>
          </div>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-xs font-semibold">
          {initials || "CL"}
        </div>
      </div>

      <nav className="mt-10 flex flex-1 flex-col gap-2">
        {dashboardNavItems.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="flex items-center justify-between rounded-[var(--radius-lg)] border border-transparent px-4 py-3 text-sm font-medium text-[color:var(--color-fg)] transition hover:border-[color:var(--color-border)] hover:bg-[color:var(--color-surface-muted)]"
          >
            <span>{item.label}</span>
            <span className="rounded-full border border-[color:var(--color-border)] px-2 py-0.5 text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-muted)]">
              {item.tag}
            </span>
          </Link>
        ))}
      </nav>

      <div className="rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] p-4 text-sm">
        <p className="text-[color:var(--color-fg)]">Usuário: {tecnicoNome}</p>
        <p className="mt-2 text-xs text-[color:var(--color-muted)]">
          Acesso ativo para gerenciamento completo.
        </p>
      </div>
    </aside>
  );
}
