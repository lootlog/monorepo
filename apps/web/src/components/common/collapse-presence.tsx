import type { ReactNode } from "react";
import { AnimatePresence } from "framer-motion";
import * as m from "framer-motion/m";
import { cn } from "cn";
import { usePrefersReducedMotion } from "@lootlog/ui/hooks/use-prefers-reduced-motion";
import { EASE_EMPHASIZED, MOTION_DURATION } from "@/lib/motion";

const COLLAPSED = { gridTemplateRows: "0fr", opacity: 0 };

const EXPANDED = { gridTemplateRows: "1fr", opacity: 1 };

interface CollapsePresenceProps {
  open: boolean;
  className?: string;
  children: ReactNode;
}

export const CollapsePresence = ({
  open,
  className,
  children,
}: CollapsePresenceProps) => {
  const prefersReducedMotion = usePrefersReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {open && (
        <m.div
          initial={COLLAPSED}
          animate={EXPANDED}
          exit={COLLAPSED}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: MOTION_DURATION.long, ease: EASE_EMPHASIZED }
          }
          className={cn("grid", className)}
        >
          <div className="min-h-0 min-w-0 overflow-hidden">{children}</div>
        </m.div>
      )}
    </AnimatePresence>
  );
};
