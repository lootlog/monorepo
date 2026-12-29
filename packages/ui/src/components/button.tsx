import { buttonVariants } from "@lootlog/ui/lib/button-variants";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import type { VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";
import { ButtonLoadingContent } from "@lootlog/ui/components/button-loading-content";
import { ButtonIndicator } from "@lootlog/ui/components/button-indicator";

import { cn } from "cn";

function Button({
  className,
  variant,
  size,
  loading,
  icon,
  disabled,
  children,
  ...props
}: ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean;
    icon?: ReactNode;
  }) {
  const hasIndicator = loading !== undefined || icon !== undefined;
  const isIconButton = size?.startsWith("icon") ?? false;

  const overlaysSpinner =
    (isIconButton && hasIndicator) || (loading !== undefined && !icon);

  const content = overlaysSpinner ? (
    <ButtonLoadingContent loading={loading}>
      {isIconButton ? (children ?? icon) : children}
    </ButtonLoadingContent>
  ) : (
    <>
      {hasIndicator && <ButtonIndicator loading={loading} icon={icon} />}
      {children}
    </>
  );

  return (
    <ButtonPrimitive
      data-slot="button"
      data-button-variant={variant ?? "default"}
      className={cn(
        overlaysSpinner && "relative",
        overlaysSpinner &&
          loading &&
          "[&>:not([data-button-spinner])]:opacity-0",
        buttonVariants({ variant, size, className }),
      )}
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || props["aria-busy"]}
    >
      {content}
    </ButtonPrimitive>
  );
}

export { Button };
