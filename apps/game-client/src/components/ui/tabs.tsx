import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { focusSiblingOnArrow } from "./primitives/roving";
import { createContext, useContext, type ComponentProps } from "react";

type TabsOrientation = "horizontal" | "vertical";

const TabsContext = createContext<{
  orientation: TabsOrientation;
  value: string | undefined;
  onValueChange: (value: string) => void;
}>({ orientation: "horizontal", value: undefined, onValueChange: () => {} });

type TabsProps = Omit<ComponentProps<"div">, "onChange"> & {
  orientation?: TabsOrientation;
  value?: string;
  onValueChange?: (value: string) => void;
};

function Tabs({
  className,
  orientation = "horizontal",
  value,
  onValueChange,
  ...props
}: TabsProps) {
  return (
    <TabsContext.Provider
      // oxlint-disable-next-line react-doctor/jsx-no-constructed-context-values -- Vite React Compiler caches this object by its fields (vite.shared.ts enables compiler: true).
      value={{
        orientation,
        value,
        onValueChange: (next) => onValueChange?.(next),
      }}
    >
      <div
        data-slot="tabs"
        data-orientation={orientation}
        className={cn(
          "ll:group/tabs ll:flex ll:gap-2 ll:data-horizontal:flex-col",
          className,
        )}
        {...props}
      />
    </TabsContext.Provider>
  );
}

const tabsListVariants = cva(
  "ll:group/tabs-list ll:inline-flex ll:w-fit ll:items-center ll:justify-center ll:gap-0.5 ll:text-muted-foreground ll:group-data-horizontal/tabs:h-9 ll:group-data-vertical/tabs:h-fit ll:group-data-vertical/tabs:flex-col",
  {
    variants: {
      variant: {
        default:
          "ll:rounded-[calc(var(--radius-sm)+--spacing(0.5))] ll:bg-black/15 ll:p-0.5",
        line: "ll:gap-1 ll:rounded-none ll:bg-transparent ll:p-0",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function TabsList({
  className,
  variant = "default",
  onKeyDown,
  ...props
}: ComponentProps<"div"> & VariantProps<typeof tabsListVariants>) {
  const { orientation } = useContext(TabsContext);

  return (
    <div
      role="tablist"
      data-slot="tabs-list"
      data-variant={variant}
      data-orientation={orientation}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        focusSiblingOnArrow(event, '[role="tab"]:not(:disabled)');
      }}
    />
  );
}

type TabsTriggerProps = Omit<ComponentProps<"button">, "value"> & {
  value: string;
};

function TabsTrigger({ className, value, ...props }: TabsTriggerProps) {
  const tabs = useContext(TabsContext);
  const active = tabs.value === value;

  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      data-active={active ? "" : undefined}
      data-orientation={tabs.orientation}
      data-slot="tabs-trigger"
      className={cn(
        "ll:relative ll:inline-flex ll:h-full ll:flex-1 ll:items-center ll:justify-center ll:gap-1.5 ll:rounded-sm ll:border-0 ll:bg-transparent ll:px-2 ll:py-0.5 ll:text-[13px] ll:font-semibold ll:whitespace-nowrap ll:text-foreground ll:transition-[color,background-color] ll:duration-150 ll:ease-out ll:group-data-vertical/tabs:w-full ll:group-data-vertical/tabs:justify-start ll:hover:bg-accent/60 ll:hover:text-foreground ll:focus-visible:outline-2 ll:focus-visible:outline-ring ll:disabled:pointer-events-none ll:disabled:opacity-50 ll:aria-disabled:pointer-events-none ll:aria-disabled:opacity-50 ll:data-active:bg-primary ll:data-active:text-primary-foreground ll:data-active:hover:bg-primary/90 ll:data-active:hover:text-primary-foreground ll:[&_svg]:pointer-events-none ll:[&_svg]:shrink-0 ll:[&_svg:not([class*=size-])]:size-3.5 ll-custom-cursor-pointer",
        "ll:group-data-[variant=line]/tabs-list:hover:bg-transparent ll:group-data-[variant=line]/tabs-list:data-active:bg-transparent",
        "ll:after:absolute ll:after:bg-primary ll:after:opacity-0 ll:after:transition-opacity ll:group-data-horizontal/tabs:after:inset-x-0 ll:group-data-horizontal/tabs:after:bottom-[-3px] ll:group-data-horizontal/tabs:after:h-0.5 ll:group-data-vertical/tabs:after:inset-y-0 ll:group-data-vertical/tabs:after:-right-1 ll:group-data-vertical/tabs:after:w-0.5 ll:group-data-[variant=line]/tabs-list:data-active:after:opacity-100",
        className,
      )}
      {...props}
      onClick={(event) => {
        props.onClick?.(event);
        tabs.onValueChange(value);
      }}
    />
  );
}

function TabsContent({
  className,
  value,
  ...props
}: ComponentProps<"div"> & { value: string }) {
  const tabs = useContext(TabsContext);

  if (tabs.value !== value) return null;

  return (
    <div
      role="tabpanel"
      data-orientation={tabs.orientation}
      data-slot="tabs-content"
      className={cn("ll:flex-1 ll:outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
