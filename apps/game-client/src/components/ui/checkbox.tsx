import { cn } from "cn";
import type { ComponentProps } from "react";

export const Checkbox = ({
  className,
  ...props
}: Omit<ComponentProps<"input">, "type">) => (
  <input
    type="checkbox"
    className={cn(
      "ll:m-0 ll:size-3.5 ll:shrink-0 ll:scheme-dark ll:accent-primary ll:focus-visible:outline-2 ll:focus-visible:outline-ring ll:mobile:size-5 ll-custom-cursor-pointer",
      className,
    )}
    {...props}
  />
);
