import { cva } from "class-variance-authority";

export const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-control text-sm font-semibold transition-[background-color,color,border-color,transform] focus-ring disabled:pointer-events-none disabled:opacity-45 focus-visible:border-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:translate-y-px aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/30 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 focus-visible:ring-destructive",
        toolbar:
          "bg-foreground/[0.055] text-foreground hover:bg-foreground/10 data-popup-open:bg-foreground/10",
        outline:
          "border border-input bg-background text-foreground hover:border-primary hover:bg-accent hover:text-accent-foreground",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:
          "hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50",
        "ghost-destructive":
          "text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:ring-destructive",
        link: "text-primary underline-offset-4 hover:underline",
        chip: "font-medium text-foreground hover:bg-muted/60 focus-visible:ring-inset focus-visible:ring-offset-0 data-popup-open:bg-muted/60 data-active:bg-primary/15 data-active:text-primary data-active:hover:bg-primary/20",
      },
      size: {
        xs: "h-7 gap-1.5 px-2 text-xs",
        sm: "h-8 gap-1.5 px-3 has-[>svg]:px-2.5",
        default: "h-9 px-4 has-[>svg]:px-3",
        lg: "h-10 px-4 has-[>svg]:px-3",
        xl: "h-11 px-6 has-[>svg]:px-4",
        "icon-xs": "size-6",
        "icon-sm": "size-8",
        icon: "size-9",
        "icon-lg": "size-10",
      },
    },
    compoundVariants: [
      { variant: "chip", size: "lg", class: "gap-1.5 px-2.5" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);
