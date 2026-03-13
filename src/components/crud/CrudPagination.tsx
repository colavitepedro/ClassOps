import { Button } from "@/components/ui/button";
import { Icons } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/link-button";

interface CrudPaginationProps {
  currentPage: number;
  totalPages: number;
  previousHref: string;
  nextHref: string;
}

export function CrudPagination({
  currentPage,
  totalPages,
  previousHref,
  nextHref,
}: CrudPaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav
      aria-label="Paginacao"
      className="mt-4 flex flex-col gap-2 border-t border-[color:var(--color-border)] pt-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-[color:var(--color-muted)]">
        Pagina <strong className="text-[color:var(--color-fg)]">{currentPage}</strong> de{" "}
        <strong className="text-[color:var(--color-fg)]">{totalPages}</strong>
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        {currentPage === 1 ? (
          <Button type="button" variant="secondary" size="sm" className="w-full sm:w-auto" disabled>
            <Icons.arrowLeft aria-hidden="true" className="h-4 w-4" />
            Anterior
          </Button>
        ) : (
          <LinkButton href={previousHref} variant="secondary" size="sm" className="w-full sm:w-auto">
            <Icons.arrowLeft aria-hidden="true" className="h-4 w-4" />
            Anterior
          </LinkButton>
        )}

        {currentPage === totalPages ? (
          <Button type="button" variant="secondary" size="sm" className="w-full sm:w-auto" disabled>
            Proxima
            <Icons.arrowLeft aria-hidden="true" className="h-4 w-4 rotate-180" />
          </Button>
        ) : (
          <LinkButton href={nextHref} variant="secondary" size="sm" className="w-full sm:w-auto">
            Proxima
            <Icons.arrowLeft aria-hidden="true" className="h-4 w-4 rotate-180" />
          </LinkButton>
        )}
      </div>
    </nav>
  );
}
