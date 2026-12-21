import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import type { ComponentProps, ReactElement } from "react";
import { Slot, type SlotProps } from "./primitives/slot";
import { Spinner } from "@/components/ui/spinner";

export const LINK_CLASS_NAME =
  "ll:text-link ll:underline ll:underline-offset-2 ll:hover:text-link/80 ll:focus-visible:outline-2 ll:focus-visible:outline-ring";

const MENU_ITEM_CLASS_NAME =
  "ll-action-menu-item ll:active:scale-100 ll:h-auto ll:min-h-7 ll:justify-start ll:px-2 ll:py-1.5 ll:text-xs ll:font-semibold ll:disabled:text-muted-foreground";

const buttonVariants = cva(
  "ll:inline-flex ll:shrink-0 ll:items-center ll:justify-center ll:gap-1.5 ll:whitespace-nowrap ll:rounded-sm ll:border ll:border-transparent ll:text-[13px] ll:font-medium ll:transition-[background-color,color,border-color,box-shadow,scale] ll:outline-none ll:active:scale-96 ll:disabled:pointer-events-none ll:disabled:opacity-50 ll:focus-visible:border-ring ll:focus-visible:ring-[3px] ll:focus-visible:ring-ring/50 ll:aria-invalid:border-destructive ll:aria-invalid:ring-destructive/20 ll:[&_svg]:pointer-events-none ll:[&_svg]:shrink-0 ll:[&_svg:not([class*=size-])]:size-3.5 ll:mobile:min-h-10 ll:mobile:min-w-10 ll:mobile:[&_svg:not([class*=size-])]:size-5 ll-custom-cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "ll:bg-primary ll:text-primary-foreground ll:hover:bg-primary/90",
        destructive:
          "ll:bg-destructive/60 ll:text-foreground ll:hover:bg-destructive/70 ll:focus-visible:ring-destructive/40",
        outline:
          "ll:border-input ll:bg-input/30 ll:text-foreground ll:hover:bg-accent ll:hover:text-accent-foreground",
        secondary:
          "ll:bg-secondary ll:text-secondary-foreground ll:hover:bg-secondary/80",
        ghost:
          "ll:text-foreground ll:hover:bg-accent/50 ll:hover:text-accent-foreground",
        link: LINK_CLASS_NAME,
        quiet:
          "ll:text-muted-foreground ll:hover:bg-white/8 ll:hover:text-foreground ll:aria-expanded:bg-white/10 ll:aria-expanded:text-foreground ll:aria-pressed:text-selected ll:aria-pressed:hover:text-selected/80",
        "quiet-destructive":
          "ll:text-muted-foreground ll:hover:bg-destructive/15 ll:hover:text-destructive",
        taskbar:
          "ll:text-foreground/80 ll:hover:bg-white/10 ll:hover:text-foreground ll:aria-expanded:bg-white/15 ll:aria-expanded:text-foreground ll:aria-pressed:bg-white/15 ll:aria-pressed:text-foreground ll:aria-pressed:shadow-[inset_0_-2px_0_var(--selected)]",
        menu: cn(
          MENU_ITEM_CLASS_NAME,
          "ll:text-popover-foreground ll:hover:bg-muted ll:focus-visible:bg-muted",
        ),
        "menu-destructive": cn(
          MENU_ITEM_CLASS_NAME,
          "ll:text-destructive ll:hover:bg-destructive/15 ll:focus-visible:bg-destructive/15",
        ),
      },
      size: {
        default:
          "ll:h-8 ll:px-3 ll:[&>svg:first-child]:-ml-0.5 ll:[&>svg:last-child]:-mr-0.5",
        sm: "ll:h-7 ll:px-2 ll:text-xs ll:[&>svg:first-child]:-ml-0.5 ll:[&>svg:last-child]:-mr-0.5",
        xs: "ll:h-6 ll:px-1.5 ll:text-xs ll:[&>svg:first-child]:-ml-0.5 ll:[&>svg:last-child]:-mr-0.5",
        icon: "ll:size-8",
        "icon-sm": "ll:size-7",
        "icon-xs": "ll:size-6",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean;
    render?: ReactElement<SlotProps>;
  };

export const Button = ({
  className,
  variant,
  size,
  loading = false,
  disabled,
  children,
  onMouseDown,
  render,
  ...props
}: ButtonProps) => {
  const handleMouseDown: ButtonProps["onMouseDown"] = (event) => {
    event.stopPropagation();
    onMouseDown?.(event);
  };

  const buttonProps = {
    "data-slot": "button",
    "data-variant": variant ?? "default",
    className: cn(
      buttonVariants({ variant, size }),
      loading && "ll:relative",
      className,
    ),
    onMouseDown: handleMouseDown,
    ...props,
    "aria-busy": loading || props["aria-busy"],
    children: loading ? (
      <>
        <span
          aria-hidden
          className="ll:absolute ll:inset-0 ll:flex ll:items-center ll:justify-center ll:animate-in ll:fade-in-0 ll:duration-150"
        >
          <Spinner />
        </span>
        <span className="ll:contents ll:invisible">{children}</span>
      </>
    ) : (
      children
    ),
  };

  if (render) return <Slot element={render} {...buttonProps} />;

  return (
    <button type="button" {...buttonProps} disabled={disabled || loading} />
  );
};
