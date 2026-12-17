import { Button } from "@lootlog/ui/components/button";
import { cn } from "cn";
import { Plus } from "lucide-react";
import type { ComponentProps } from "react";
import { TOOLBAR_BUTTON } from "./toolbar-button";

type CreateButtonProps = Pick<
  ComponentProps<typeof Button>,
  "loading" | "disabled" | "onClick" | "nativeButton" | "render"
> & {
  children: string;
  size?: "sm" | "default";
  toolbar?: boolean;
  iconOnly?: boolean;
};

export const CreateButton = ({
  children,
  size = "default",
  toolbar,
  iconOnly,
  ...props
}: CreateButtonProps) => (
  <Button
    {...props}
    type={props.nativeButton === false ? undefined : "button"}
    data-toolbar-create={toolbar || undefined}
    aria-label={iconOnly ? children : undefined}
    variant="ghost"
    size={iconOnly ? "icon-lg" : toolbar ? TOOLBAR_BUTTON.size : size}
    className={cn(
      "text-primary hover:text-primary",
      toolbar && "max-md:size-11 max-md:p-0",
    )}
  >
    <Plus
      aria-hidden="true"
      className={toolbar ? "size-4 max-md:size-6" : "size-4"}
    />
    {!iconOnly && (
      <span className={toolbar ? "max-md:sr-only" : undefined}>{children}</span>
    )}
  </Button>
);
