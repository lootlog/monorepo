"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";

import { cn } from "cn";
import { useInFilterBar } from "@lootlog/ui/components/filter-bar-context";
import { useRef } from "react";
import { useHorizontalWheelScroll } from "../hooks/use-horizontal-wheel-scroll";

function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  );
}

const tabsListSizes = {
  sm: "h-8",
  default: "h-9",
  lg: "h-10",
  band: "h-(--band-tabs-height)",
};

const tabsListVariants = {
  pill: "rounded-lg border border-border",
  flush: "rounded-none",
  chips: "gap-1 rounded-control bg-transparent",
  underline:
    "w-full rounded-none border-b border-border bg-transparent sm:px-1",
  vertical:
    "h-auto w-full flex-col items-stretch gap-0.5 overflow-visible rounded-none bg-transparent",
};

function TabsList({
  className,
  size = "default",
  variant = "pill",
  children,
  ...props
}: Omit<TabsPrimitive.List.Props, "ref"> & {
  size?: keyof typeof tabsListSizes;
  variant?: keyof typeof tabsListVariants;
}) {
  const shownVariant = useInFilterBar() ? "chips" : variant;
  const viewportRef = useRef<HTMLDivElement>(null);
  useHorizontalWheelScroll(viewportRef);

  return (
    <TabsPrimitive.List
      ref={viewportRef}
      data-slot="tabs-list"
      data-size={size}
      data-variant={shownVariant}
      className={cn(
        tabsListSizes[size],
        "group/tabs-list relative isolate inline-flex w-fit max-w-full items-stretch overflow-x-auto bg-background [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        tabsListVariants[shownVariant],
        className,
      )}
      {...props}
    >
      {children}
      <TabsPrimitive.Indicator
        data-slot="tabs-indicator"
        className="absolute top-0 left-(--active-tab-left) -z-10 h-full w-(--active-tab-width) rounded-[inherit] bg-primary transition-[left,width] duration-150 ease-emphasized group-data-[variant=chips]/tabs-list:bg-primary/15 group-data-[variant=underline]/tabs-list:top-auto group-data-[variant=underline]/tabs-list:bottom-0 group-data-[variant=underline]/tabs-list:z-0 group-data-[variant=underline]/tabs-list:h-0.5 group-data-[variant=underline]/tabs-list:rounded-full group-data-[variant=vertical]/tabs-list:top-(--active-tab-top) group-data-[variant=vertical]/tabs-list:left-0 group-data-[variant=vertical]/tabs-list:h-(--active-tab-height) group-data-[variant=vertical]/tabs-list:w-full group-data-[variant=vertical]/tabs-list:rounded-md group-data-[variant=vertical]/tabs-list:bg-accent group-data-[variant=vertical]/tabs-list:transition-[top,height] motion-reduce:transition-none"
      />
    </TabsPrimitive.List>
  );
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[inherit] px-3 max-sm:group-data-[size=band]/tabs-list:px-2 text-sm font-medium whitespace-nowrap text-foreground outline-none transition-[color,scale] duration-150 ease-emphasized focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 data-active:text-primary-foreground group-data-[variant=chips]/tabs-list:text-muted-foreground group-data-[variant=chips]/tabs-list:hover:text-foreground group-data-[variant=chips]/tabs-list:data-active:text-primary group-data-[variant=underline]/tabs-list:relative group-data-[variant=underline]/tabs-list:flex-none group-data-[variant=underline]/tabs-list:text-muted-foreground group-data-[variant=underline]/tabs-list:transition-colors group-data-[variant=underline]/tabs-list:hover:text-foreground group-data-[variant=underline]/tabs-list:focus-visible:ring-0 group-data-[variant=underline]/tabs-list:active:scale-100 group-data-[variant=underline]/tabs-list:data-active:text-foreground group-data-[variant=underline]/tabs-list:after:pointer-events-none group-data-[variant=underline]/tabs-list:after:absolute group-data-[variant=underline]/tabs-list:after:inset-x-1 group-data-[variant=underline]/tabs-list:after:inset-y-2 group-data-[variant=underline]/tabs-list:after:rounded-md group-data-[variant=underline]/tabs-list:focus-visible:after:ring-2 group-data-[variant=underline]/tabs-list:focus-visible:after:ring-ring group-data-[variant=vertical]/tabs-list:flex-none group-data-[variant=vertical]/tabs-list:flex-col group-data-[variant=vertical]/tabs-list:items-start group-data-[variant=vertical]/tabs-list:gap-0 group-data-[variant=vertical]/tabs-list:rounded-md group-data-[variant=vertical]/tabs-list:px-3 group-data-[variant=vertical]/tabs-list:py-2 group-data-[variant=vertical]/tabs-list:text-left group-data-[variant=vertical]/tabs-list:text-muted-foreground group-data-[variant=vertical]/tabs-list:hover:text-foreground group-data-[variant=vertical]/tabs-list:active:scale-100 group-data-[variant=vertical]/tabs-list:data-active:text-foreground motion-reduce:transition-none motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("flex-1 outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
