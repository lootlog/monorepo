"use client";

import * as React from "react";
import { useRender } from "@base-ui/react/use-render";
import { observeScrollAreaInset } from "../lib/observe-scroll-area-inset";

import { cn } from "cn";

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <table
      data-slot="table"
      className={cn(
        "w-full caption-bottom text-sm [&_tr[data-state=expanded-detail]]:bg-muted/40 [&_tr[data-state=expanded-detail]]:hover:bg-muted/40",
        className,
      )}
      {...props}
    />
  );
}

function TableHeader({
  className,
  ref,
  ...props
}: React.ComponentProps<"thead">) {
  return useRender({
    defaultTagName: "thead",
    ref: [observeScrollAreaInset, ref ?? null],
    state: { slot: "table-header" },
    props: {
      ...props,
      className: cn("bg-secondary/45 [&_tr]:border-b", className),
    },
  });
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  );
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className,
      )}
      {...props}
    />
  );
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b border-border/70 transition-colors hover:bg-accent/35 data-[state=selected]:bg-primary/12 [&_td:last-child]:pr-4 [&_td:first-child]:pl-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4",
        className,
      )}
      {...props}
    />
  );
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 whitespace-nowrap px-2 text-left align-middle text-xs font-semibold text-muted-foreground [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className,
      )}
      {...props}
    />
  );
}

function TableCell({
  className,
  as: Component = "td",
  ...props
}: React.ComponentProps<"th"> & { as?: "td" | "th" }) {
  return (
    <Component
      data-slot="table-cell"
      className={cn(
        "h-11 whitespace-nowrap p-2 align-middle [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className,
      )}
      {...props}
    />
  );
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("text-muted-foreground mt-4 text-sm", className)}
      {...props}
    />
  );
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
};
