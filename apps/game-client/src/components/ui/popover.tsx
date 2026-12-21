import * as React from "react";
import { cn } from "cn";
import type { FloatingAnchor } from "./primitives/floating";
import {
  FloatingPopup,
  type FloatingPopupProps,
} from "./primitives/floating-popup";
import {
  requestOpenChange,
  type OpenChangeHandler,
  type OpenChangeReason,
} from "./primitives/open-change";
import { applyRefs, Slot, type SlotProps } from "./primitives/slot";

type PopoverState = {
  open: boolean;
  triggerRef: React.RefObject<HTMLElement | null>;
  setOpen: (open: boolean, reason: OpenChangeReason, event: Event) => void;
};

const PopoverContext = React.createContext<PopoverState | null>(null);

const usePopover = () => {
  const popover = React.useContext(PopoverContext);

  if (!popover) throw new Error("Popover parts must be inside <Popover>");

  return popover;
};

type PopoverProps = {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: OpenChangeHandler;
  children?: React.ReactNode;
};

function Popover({
  open,
  defaultOpen = false,
  onOpenChange,
  children,
}: PopoverProps) {
  const [ownOpen, setOwnOpen] = React.useState(defaultOpen);
  const triggerRef = React.useRef<HTMLElement>(null);

  return (
    <PopoverContext.Provider
      // oxlint-disable-next-line react-doctor/jsx-no-constructed-context-values -- Vite React Compiler caches this object by its fields (vite.shared.ts enables compiler: true).
      value={{
        open: open ?? ownOpen,
        triggerRef,
        setOpen: (next, reason, event) => {
          if (requestOpenChange(onOpenChange, next, reason, event)) {
            setOwnOpen(next);
          }
        },
      }}
    >
      {children}
    </PopoverContext.Provider>
  );
}

type PopoverTriggerProps = React.ComponentProps<"button"> & {
  asChild?: boolean;
};

function PopoverTrigger({
  asChild,
  children,
  ref,
  onClick,
  ...props
}: PopoverTriggerProps) {
  const { open, setOpen, triggerRef } = usePopover();

  const triggerProps = {
    "data-slot": "popover-trigger",
    "aria-expanded": open,
    "aria-haspopup": "dialog" as const,
    "data-popup-open": open ? "" : undefined,
    ...props,
    ref: (element: HTMLElement | null) =>
      applyRefs<HTMLElement>(element, triggerRef, ref),
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      setOpen(!open, "trigger-press", event.nativeEvent);
    },
  };

  if (asChild && React.isValidElement<SlotProps>(children)) {
    return <Slot element={children} {...triggerProps} />;
  }

  return (
    <button type="button" {...triggerProps}>
      {children}
    </button>
  );
}

type PopoverAnchor =
  | FloatingAnchor
  | React.RefObject<FloatingAnchor | null>
  | null;

type PopoverContentProps = Omit<
  FloatingPopupProps,
  "open" | "getAnchor" | "getTrigger" | "onDismiss" | "positionerClassName"
> & {
  anchor?: PopoverAnchor;
};

const resolveAnchor = (anchor: PopoverAnchor | undefined) =>
  anchor && "current" in anchor ? anchor.current : anchor;

function PopoverContent({
  align = "center",
  anchor,
  children,
  className,
  collisionPadding = 8,
  sideOffset = 8,
  ...props
}: PopoverContentProps) {
  const { open, setOpen, triggerRef } = usePopover();

  return (
    <FloatingPopup
      open={open}
      getAnchor={() => resolveAnchor(anchor) ?? triggerRef.current}
      getTrigger={() => triggerRef.current}
      onDismiss={(reason, event) => setOpen(false, reason, event)}
      positionerClassName="ll:z-[500]"
      align={align}
      collisionPadding={collisionPadding}
      sideOffset={sideOffset}
      role="dialog"
      data-slot="popover-content"
      className={cn(
        "ll:bg-black ll:border ll:border-white/50 ll:shadow-[2px_2px_3px_3px_rgba(12,13,13,0.4)] ll:text-popover-foreground ll:animate-in ll:fade-in-0 ll:zoom-in-95 ll:data-[ending-style]:animate-out ll:data-[ending-style]:fade-out-0 ll:data-[ending-style]:zoom-out-95 ll:data-[side=bottom]:slide-in-from-top-2 ll:data-[side=left]:slide-in-from-right-2 ll:data-[side=right]:slide-in-from-left-2 ll:data-[side=top]:slide-in-from-bottom-2 ll:z-[500] ll:origin-(--transform-origin) ll:rounded-lg ll:p-2 ll:outline-hidden",
        className,
      )}
      {...props}
    >
      {children}
    </FloatingPopup>
  );
}

export { Popover, PopoverTrigger, PopoverContent };

export const preservePopoverOnMenuPress =
  (onOpenChange: OpenChangeHandler): OpenChangeHandler =>
  (open, details) => {
    if (
      !open &&
      details.reason === "outside-press" &&
      details.event.target instanceof Element &&
      details.event.target.closest('[role="menu"]')
    ) {
      details.cancel();

      return;
    }

    onOpenChange(open, details);
  };
