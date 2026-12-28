import { DialogContent } from "@lootlog/ui/components/dialog";
import { cn } from "cn";
import type { ComponentProps } from "react";

type ScrollableDialogContentProps = Pick<
  ComponentProps<typeof DialogContent>,
  "children" | "initialFocus" | "finalFocus" | "aria-describedby"
> & {
  width?: "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl";
};

const widths = {
  md: "sm:max-w-md",
  lg: "sm:max-w-lg",
  xl: "sm:max-w-xl",
  "2xl": "sm:max-w-2xl",
  "3xl": "sm:max-w-3xl",
  "4xl": "sm:max-w-4xl",
};

export function ScrollableDialogContent({
  width = "md",
  ...props
}: ScrollableDialogContentProps) {
  return (
    <DialogContent
      className={cn("flex flex-col wrap-anywhere", widths[width])}
      {...props}
    />
  );
}
