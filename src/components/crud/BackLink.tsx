import Link from "next/link";
import type { ComponentProps } from "react";

import { Icons } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

interface BackLinkProps extends Omit<ComponentProps<typeof Link>, "href"> {
  href: string;
  label?: string;
}

export function BackLink({
  href,
  label = "Voltar",
  prefetch = false,
  className,
  ...props
}: BackLinkProps) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      className={cn(
        "group inline-flex items-center gap-2 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-3 py-1.5 text-sm text-[color:var(--color-muted)] shadow-sm transition hover:border-[color:var(--color-fg)]/20 hover:bg-[color:var(--color-surface-muted)] hover:text-[color:var(--color-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]/25",
        className,
      )}
      {...props}
    >
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-muted)] transition group-hover:border-[color:var(--color-fg)]/20 group-hover:text-[color:var(--color-fg)]">
        <Icons.arrowLeft aria-hidden="true" className="h-3.5 w-3.5" />
      </span>
      <span>{label}</span>
    </Link>
  );
}
