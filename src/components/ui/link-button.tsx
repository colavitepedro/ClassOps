import Link from "next/link";
import * as React from "react";

import {
  buttonClassName,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button";

export type LinkButtonProps = React.ComponentProps<typeof Link> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function LinkButton({
  variant = "primary",
  size = "md",
  prefetch,
  className,
  ...props
}: LinkButtonProps) {
  return (
    <Link
      {...props}
      prefetch={prefetch}
      className={buttonClassName({ variant, size, className })}
    />
  );
}
