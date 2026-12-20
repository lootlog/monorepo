import { cva } from "class-variance-authority";

export const badgeVariants = cva(
  "inline-flex items-center rounded-full border font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        outline: "text-foreground",
        tinted: "border-primary/30 bg-primary/10 text-primary",
        live: "border-signal-live/30 bg-signal-live/10 text-signal-live",
        ready: "border-signal-ready/30 bg-signal-ready/10 text-signal-ready",
        timer: "border-signal-timer/30 bg-signal-timer/10 text-signal-timer",
        alert: "border-signal-alert/30 bg-signal-alert/10 text-signal-alert",
      },
      size: {
        default: "px-2.5 py-0.5 text-xs",
        sm: "h-5 gap-1 px-2 py-0 text-2xs",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);
