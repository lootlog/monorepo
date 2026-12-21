import {
  ToggleGroupPrimitive,
  type ToggleGroupPrimitiveProps,
} from "./primitives/toggle-group-primitive";
import {
  TogglePrimitive,
  type TogglePrimitiveProps,
} from "./primitives/toggle-primitive";
import type { VariantProps } from "class-variance-authority";
import * as React from "react";
import { toggleVariants } from "@/components/ui/toggle";
import { cn } from "cn";

const ToggleGroupContext = React.createContext<
  VariantProps<typeof toggleVariants> & {
    spacing?: number;
    orientation?: "horizontal" | "vertical";
  }
>({
  size: "default",
  variant: "default",
  spacing: 2,
  orientation: "horizontal",
});

function ToggleGroup<Value extends string>({
  className,
  variant,
  size,
  spacing = 2,
  orientation = "horizontal",
  children,
  ...props
}: ToggleGroupPrimitiveProps<Value> &
  VariantProps<typeof toggleVariants> & {
    spacing?: number;
    orientation?: "horizontal" | "vertical";
  }) {
  return (
    <ToggleGroupPrimitive
      data-slot="toggle-group"
      data-variant={variant}
      data-size={size}
      data-spacing={spacing}
      style={{ "--gap": spacing }}
      className={cn(
        "ll:group/toggle-group ll:flex ll:w-fit ll:flex-row ll:items-center ll:gap-[--spacing(var(--gap))] ll:rounded-sm ll:data-vertical:flex-col ll:data-vertical:items-stretch",
        className,
      )}
      orientation={orientation}
      {...props}
    >
      <ToggleGroupContext.Provider
        // oxlint-disable-next-line react-doctor/jsx-no-constructed-context-values -- Vite React Compiler caches this object by its fields (vite.shared.ts enables compiler: true).
        value={{ variant, size, spacing, orientation }}
      >
        {children}
      </ToggleGroupContext.Provider>
    </ToggleGroupPrimitive>
  );
}

function ToggleGroupItem({
  className,
  children,
  variant = "default",
  size = "default",
  ...props
}: TogglePrimitiveProps & VariantProps<typeof toggleVariants>) {
  const context = React.useContext(ToggleGroupContext);

  return (
    <TogglePrimitive
      data-slot="toggle-group-item"
      data-variant={context.variant || variant}
      data-size={context.size || size}
      data-spacing={context.spacing}
      className={cn(
        "ll:shrink-0 ll:group-data-[spacing=0]/toggle-group:rounded-none ll:group-data-[spacing=0]/toggle-group:px-2 ll:focus:z-10 ll:focus-visible:z-10 ll:group-data-horizontal/toggle-group:data-[spacing=0]:first:rounded-l-sm ll:group-data-vertical/toggle-group:data-[spacing=0]:first:rounded-t-sm ll:group-data-horizontal/toggle-group:data-[spacing=0]:last:rounded-r-sm ll:group-data-vertical/toggle-group:data-[spacing=0]:last:rounded-b-sm ll:group-data-horizontal/toggle-group:data-[spacing=0]:data-[variant=outline]:border-l-0 ll:group-data-vertical/toggle-group:data-[spacing=0]:data-[variant=outline]:border-t-0 ll:group-data-horizontal/toggle-group:data-[spacing=0]:data-[variant=outline]:first:border-l ll:group-data-vertical/toggle-group:data-[spacing=0]:data-[variant=outline]:first:border-t",
        toggleVariants({
          variant: context.variant || variant,
          size: context.size || size,
        }),
        className,
      )}
      {...props}
    >
      {children}
    </TogglePrimitive>
  );
}

export { ToggleGroup, ToggleGroupItem };
