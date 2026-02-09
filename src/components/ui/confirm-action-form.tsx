"use client";

import * as React from "react";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";

type ServerAction = (formData: FormData) => void | Promise<void>;

export interface ConfirmActionFormProps
  extends Omit<React.FormHTMLAttributes<HTMLFormElement>, "action"> {
  action: ServerAction;
  confirmTitle: string;
  confirmDescription?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
}

export function ConfirmActionForm({
  action,
  confirmTitle,
  confirmDescription,
  confirmLabel,
  cancelLabel,
  tone = "default",
  onSubmit,
  children,
  ...props
}: ConfirmActionFormProps) {
  const [open, setOpen] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);
  const allowSubmitRef = React.useRef(false);

  return (
    <>
      <form
        ref={formRef}
        action={action}
        onSubmit={(event) => {
          onSubmit?.(event);
          if (event.defaultPrevented) {
            return;
          }

          if (allowSubmitRef.current) {
            allowSubmitRef.current = false;
            return;
          }

          event.preventDefault();
          setOpen(true);
        }}
        {...props}
      >
        {children}
      </form>

      <ConfirmDialog
        open={open}
        title={confirmTitle}
        description={confirmDescription}
        confirmLabel={confirmLabel}
        cancelLabel={cancelLabel}
        tone={tone}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          allowSubmitRef.current = true;
          setOpen(false);
          formRef.current?.requestSubmit();
        }}
      />
    </>
  );
}

