import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Icons } from "@/components/ui/icons";

interface CrudPageHeaderProps {
  title: string;
  description: string;
  createHref?: string;
  createLabel?: string;
}

export function CrudPageHeader({
  title,
  description,
  createHref,
  createLabel = "Criar novo",
}: CrudPageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)] sm:text-3xl">
          {title}
        </h1>
        <p className="max-w-2xl text-sm text-[color:var(--color-muted)] sm:text-base">
          {description}
        </p>
      </div>
      {createHref ? (
        <Link href={createHref}>
          <Button size="md">
            <Icons.plus aria-hidden="true" className="h-5 w-5" />
            {createLabel}
          </Button>
        </Link>
      ) : null}
    </div>
  );
}
