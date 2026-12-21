import {
  TogglePrimitive,
  type TogglePrimitiveProps,
} from "./primitives/toggle-primitive";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const toggleVariants = cva(
  "ll:group/toggle ll:inline-flex ll:items-center ll:justify-center ll:gap-1 ll:rounded-sm ll:text-[13px] ll:font-medium ll:whitespace-nowrap ll:transition-all ll:outline-none ll:hover:bg-muted ll:hover:text-foreground ll:focus-visible:border-ring ll:focus-visible:ring-[3px] ll:focus-visible:ring-ring/50 ll:disabled:pointer-events-none ll:disabled:opacity-50 ll:aria-invalid:border-destructive ll:data-pressed:bg-accent ll:data-pressed:text-accent-foreground ll:data-pressed:hover:bg-accent/80 ll:aria-invalid:ring-destructive/40 ll:[&_svg]:pointer-events-none ll:[&_svg]:shrink-0 ll:[&_svg:not([class*=size-])]:size-4 ll:mobile:min-h-10 ll:mobile:min-w-10 ll-custom-cursor-pointer",
  {
    variants: {
      variant: {
        default: "ll:bg-transparent",
        outline:
          "ll:border ll:border-input ll:bg-transparent ll:hover:bg-muted",
      },
      size: {
        default: "ll:h-8 ll:min-w-8 ll:px-2.5",
        sm: "ll:h-7 ll:min-w-7 ll:rounded-sm ll:px-2 ll:text-xs ll:[&_svg:not([class*=size-])]:size-3.5",
        xs: "ll:h-6 ll:min-w-6 ll:px-1.5 ll:text-xs ll:[&_svg:not([class*=size-])]:size-3",
        lg: "ll:h-9 ll:min-w-9 ll:px-2.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Toggle({
  className,
  variant = "default",
  size = "default",
  ...props
}: TogglePrimitiveProps & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Toggle, toggleVariants };
