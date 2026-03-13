import Link from "next/link";

import { buttonClassName } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatInAppTimeZone } from "@/lib/datetime";

export function Topbar() {
  const formatted = formatInAppTimeZone(new Date(), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <header className="sticky top-0 z-10 border-b border-[color:var(--color-border)] bg-[color:var(--color-surface)]/95 px-6 py-4 shadow-sm backdrop-blur md:px-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm text-[color:var(--color-muted)]">{formatted}</p>
          <h1 className="text-lg font-semibold text-[color:var(--color-fg)]">Painel</h1>
        </div>
        <div className="flex w-full flex-1 items-center gap-3 md:w-auto md:flex-initial">
          <Input placeholder="Buscar aulas, usuários e processos..." />
          <Link
            href="/login"
            className={buttonClassName({
              variant: "ghost",
              size: "md",
              className: "w-full whitespace-nowrap md:w-auto",
            })}
          >
            Entrar
          </Link>
        </div>
      </div>
    </header>
  );
}
