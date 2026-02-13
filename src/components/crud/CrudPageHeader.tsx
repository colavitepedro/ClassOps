import Link from "next/link";

import { LinkButton } from "@/components/ui/link-button";
import { type ButtonVariant } from "@/components/ui/button";
import { type IconName, Icons } from "@/components/ui/icons";

interface CrudPageHeaderProps {
  title: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
  createHref?: string;
  createLabel?: string;
  createIcon?: IconName;
  createVariant?: ButtonVariant;
  createClassName?: string;
}

export function CrudPageHeader({
  title,
  description,
  backHref,
  backLabel = "Voltar",
  createHref,
  createLabel = "Criar novo",
  createIcon = "plus",
  createVariant = "primary",
  createClassName,
}: CrudPageHeaderProps) {
  const CreateIcon = Icons[createIcon];

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-2">
        {backHref ? (
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 text-sm text-[color:var(--color-muted)] transition hover:text-[color:var(--color-fg)] hover:underline"
          >
            <Icons.arrowLeft aria-hidden="true" className="h-4 w-4" />
            {backLabel}
          </Link>
        ) : null}
        <h1 className="text-2xl font-semibold text-[color:var(--color-fg)] sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-sm text-[color:var(--color-muted)] sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
      {createHref ? (
        <LinkButton
          href={createHref}
          size="md"
          variant={createVariant}
          className={createClassName}
        >
          <CreateIcon aria-hidden="true" className="h-5 w-5" />
          {createLabel}
        </LinkButton>
      ) : null}
    </div>
  );
}
