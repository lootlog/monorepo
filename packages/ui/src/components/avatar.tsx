import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar";

import { cn } from "cn";

const Avatar = ({ className, ref, ...props }: AvatarPrimitive.Root.Props) => (
  <AvatarPrimitive.Root
    ref={ref}
    className={cn(
      "relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full",
      className,
    )}
    {...props}
  />
);

const AvatarImage = ({
  className,
  ref,
  ...props
}: AvatarPrimitive.Image.Props) => (
  <AvatarPrimitive.Image
    ref={ref}
    className={cn("aspect-square h-full w-full", className)}
    {...props}
  />
);

const AvatarFallback = ({
  className,
  ref,
  ...props
}: AvatarPrimitive.Fallback.Props) => (
  <AvatarPrimitive.Fallback
    ref={ref}
    className={cn(
      "flex h-full w-full items-center justify-center rounded-full bg-muted",
      className,
    )}
    {...props}
  />
);

export { Avatar, AvatarImage, AvatarFallback };
