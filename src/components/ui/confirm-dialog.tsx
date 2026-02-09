"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";

type ConfirmTone = "default" | "danger";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  tone = "default",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = React.useRef<HTMLButtonElement>(null);
  const previousActive = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (!open) {
      return;
    }

    previousActive.current = document.activeElement as HTMLElement | null;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    queueMicrotask(() => cancelRef.current?.focus());

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = originalOverflow;
      previousActive.current?.focus?.();
    };
  }, [open, onCancel]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 grid place-items-center px-4"
    >
      <button
        type="button"
        onClick={onCancel}
        className="absolute inset-0 bg-black/40"
        aria-label="Fechar"
      />

      <div className="relative w-full max-w-md overflow-hidden rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-[0_30px_70px_rgba(0,0,0,0.35)]">
        <div className="p-5 sm:p-6">
          <p className="text-lg font-semibold text-[color:var(--color-fg)]">{title}</p>
          {description ? (
            <p className="mt-2 text-sm text-[color:var(--color-muted)]">{description}</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-2 border-t border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] p-4 sm:flex-row sm:justify-end">
          <Button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            variant="secondary"
            className="w-full sm:w-auto"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            variant={tone === "danger" ? "danger" : "primary"}
            className="w-full sm:w-auto"
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
