import { Avatar as BaseAvatar } from "@base-ui/react/avatar";
import { cn } from "cn";

const Avatar = ({ className, ref, ...props }: BaseAvatar.Root.Props) => (
  <BaseAvatar.Root
    ref={ref}
    className={cn(
      "ll:relative ll:flex ll:size-10 ll:shrink-0 ll:select-none ll:overflow-hidden ll:rounded-sm ll:bg-black/25 ll:text-xs ll:font-semibold ll:leading-none ll:text-foreground",
      className,
    )}
    {...props}
  />
);

const AvatarImage = ({ className, ref, ...props }: BaseAvatar.Image.Props) => (
  <BaseAvatar.Image
    ref={ref}
    className={cn("ll:size-full ll:object-cover", className)}
    {...props}
  />
);

const AvatarFallback = ({
  className,
  ref,
  ...props
}: BaseAvatar.Fallback.Props) => (
  <BaseAvatar.Fallback
    ref={ref}
    className={cn(
      "ll:flex ll:size-full ll:items-center ll:justify-center",
      className,
    )}
    {...props}
  />
);

export { Avatar, AvatarImage, AvatarFallback };
