import type { User } from "@supabase/supabase-js";
import Link from "next/link";

import { signOut } from "@/app/auth/actions";
import { dashboardNavItems } from "@/components/layout/dashboard-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface AdminTopbarProps {
  user: User;
  tecnicoNome: string;
}

export function AdminTopbar({ user, tecnicoNome }: AdminTopbarProps) {
  const today = new Date();
  const formatted = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(today);

  return (
    <header className="sticky top-0 z-10 border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)]/95 px-4 py-4 shadow-sm backdrop-blur sm:px-6 md:px-10">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <p className="text-sm text-[color:var(--color-muted)]">{formatted}</p>
          <h1 className="text-lg font-semibold text-[color:var(--color-fg)]">Visão geral</h1>
        </div>

        <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
          <Input
            placeholder="Buscar aulas, estoque ou disciplinas..."
            className="w-full sm:min-w-[260px]"
          />
          <div className="flex items-center justify-between gap-3 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-4 py-2 text-xs uppercase tracking-[0.16em] text-[color:var(--color-muted)]">
            <span className="truncate">{tecnicoNome}</span>
            <span className="h-2 w-2 rounded-full bg-[color:var(--color-success)]" />
          </div>
          <span className="hidden self-center text-sm text-[color:var(--color-muted)] lg:inline">
            {user.email}
          </span>
          <form action={signOut}>
            <Button variant="secondary" type="submit" className="w-full sm:w-auto">
              Sair
            </Button>
          </form>
        </div>
      </div>
      <div className="mt-4 flex gap-2 overflow-x-auto pb-1 lg:hidden">
        {dashboardNavItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="whitespace-nowrap rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[color:var(--color-fg)]"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </header>
  );
}
