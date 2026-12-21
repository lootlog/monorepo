import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "cn";
import { useMobileMode } from "@/hooks/ui/use-mobile-mode";
import type { CursorTooltipOffsets } from "./cursor-tooltip-placement";
import {
  ensureCursorTracking,
  getCursorPoint,
  registerCursorFollower,
} from "./cursor-follower";
import { placeFloating, trackFloating } from "./primitives/floating";
import type { OpenChangeHandler } from "./primitives/open-change";
import { applyRefs, Slot, type SlotProps } from "./primitives/slot";
import {
  createTooltipHandle,
  type TooltipHandle,
} from "./primitives/tooltip-handle";
import { getLootlogPortalContainer } from "./theme-boundary";

const TooltipDelayContext = React.createContext(0);

type TooltipState = {
  handle: TooltipHandle<unknown>;
  open: boolean;
  trigger: HTMLElement | null;
  followsCursor: boolean;
};

const TooltipContext = React.createContext<TooltipState | null>(null);

type TooltipProviderProps = {
  delayDuration?: number;
  children?: React.ReactNode;
};

function TooltipProvider({
  delayDuration = 0,
  children,
}: TooltipProviderProps) {
  return (
    <TooltipDelayContext.Provider value={delayDuration}>
      {children}
    </TooltipDelayContext.Provider>
  );
}

type TooltipProps<Payload> = {
  open?: boolean;
  disabled?: boolean;
  onOpenChange?: OpenChangeHandler;
  handle?: TooltipHandle<Payload>;
  children?:
    | React.ReactNode
    | ((state: { payload: Payload | undefined }) => React.ReactNode);
};

function Tooltip<Payload = undefined>({
  open,
  disabled,
  onOpenChange,
  handle,
  children,
}: TooltipProps<Payload>) {
  const [ownHandle] = React.useState(() => createTooltipHandle<Payload>());
  const activeHandle = handle ?? ownHandle;
  const { isMobile, coarsePointer } = useMobileMode();
  const isDisabled = Boolean(disabled || isMobile || coarsePointer);

  const state = React.useSyncExternalStore(
    activeHandle.subscribe,
    activeHandle.getState,
  );

  const isOpen = !isDisabled && (open ?? state.open);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- hands the latest disabled flag and open listener to the handle that detached triggers call
  React.useLayoutEffect(() => {
    activeHandle.control({ disabled: isDisabled, onOpenChange });
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- document listeners that close the open tooltip on an outside press or Escape
  React.useEffect(() => {
    if (!state.open) return undefined;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !state.trigger?.contains(event.target)
      ) {
        activeHandle.hide(null, "outside-press", event);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") activeHandle.hide(null, "escape-key", event);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeHandle, state.open, state.trigger]);

  return (
    <TooltipContext.Provider
      // oxlint-disable-next-line react-doctor/jsx-no-constructed-context-values -- Vite React Compiler caches this object by its fields (vite.shared.ts enables compiler: true).
      value={{
        // SAFETY: only a trigger declared with this tooltip's payload type reads the handle back.
        handle: activeHandle as TooltipHandle<unknown>,
        open: isOpen,
        trigger: state.trigger,
        followsCursor: state.reason === "trigger-hover",
      }}
    >
      {children instanceof Function
        ? children({ payload: state.payload })
        : children}
    </TooltipContext.Provider>
  );
}

type TooltipTriggerProps<Payload> = React.ComponentProps<"button"> & {
  asChild?: boolean;
  handle?: TooltipHandle<Payload>;
  payload?: Payload;
};

function TooltipTrigger<Payload = undefined>({
  asChild,
  children,
  handle,
  payload,
  ref,
  ...props
}: TooltipTriggerProps<Payload>) {
  const tooltip = React.useContext(TooltipContext);
  const delay = React.useContext(TooltipDelayContext);
  const delayTimerRef = React.useRef<number>(null);
  const elementRef = React.useRef<HTMLElement>(null);

  // SAFETY: a trigger without its own handle sits inside the Tooltip whose payload type it declares.
  const activeHandle = (handle ?? tooltip?.handle) as
    | TooltipHandle<Payload>
    | undefined;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- pushes a changed payload to the shared tooltip that this trigger currently has open
  React.useLayoutEffect(() => {
    if (elementRef.current) activeHandle?.refresh(elementRef.current, payload);
  }, [activeHandle, payload]);

  const cancelDelay = () => {
    if (delayTimerRef.current !== null) {
      window.clearTimeout(delayTimerRef.current);
      delayTimerRef.current = null;
    }
  };

  const hide = (
    reason: "trigger-hover" | "trigger-focus" | "trigger-press",
    event: React.SyntheticEvent<HTMLElement>,
  ) => {
    cancelDelay();
    activeHandle?.hide(event.currentTarget, reason, event.nativeEvent);
  };

  const triggerProps = {
    "data-slot": "tooltip-trigger",
    ...props,
    ref: (element: HTMLElement | null) => {
      if (element) activeHandle?.anchorTo(element);

      return applyRefs<HTMLElement>(element, ref, elementRef);
    },
    onMouseEnter: (event: React.MouseEvent<HTMLElement>) => {
      const trigger = event.currentTarget;
      const nativeEvent = event.nativeEvent;

      const show = () =>
        activeHandle?.show(trigger, payload, "trigger-hover", nativeEvent);

      cancelDelay();

      if (delay > 0) {
        delayTimerRef.current = window.setTimeout(show, delay);
      } else {
        show();
      }
    },
    onMouseLeave: (event: React.MouseEvent<HTMLElement>) =>
      hide("trigger-hover", event),
    onFocus: (event: React.FocusEvent<HTMLElement>) => {
      if (event.target.matches(":focus-visible")) {
        activeHandle?.show(
          event.currentTarget,
          payload,
          "trigger-focus",
          event.nativeEvent,
        );
      }
    },
    onBlur: (event: React.FocusEvent<HTMLElement>) =>
      hide("trigger-focus", event),
    onPointerDown: (event: React.PointerEvent<HTMLElement>) =>
      hide("trigger-press", event),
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

const CURSOR_OFFSETS: CursorTooltipOffsets = {
  sideOffset: 14,
  alignOffset: 6,
  padding: 8,
};

type TooltipContentProps = React.ComponentProps<"div"> & {
  collisionPadding?: number;
  sideOffset?: number;
  growsWhileOpen?: boolean;
};

function TooltipContent({
  children,
  className,
  collisionPadding = CURSOR_OFFSETS.padding,
  sideOffset = CURSOR_OFFSETS.sideOffset,
  growsWhileOpen = false,
  ...props
}: TooltipContentProps) {
  const tooltip = React.useContext(TooltipContext);
  ensureCursorTracking();

  if (!tooltip?.open) return null;

  const { followsCursor, trigger } = tooltip;

  const position = (element: HTMLDivElement | null) => {
    if (!element) return undefined;

    if (followsCursor && getCursorPoint()) {
      return registerCursorFollower(element, {
        ...CURSOR_OFFSETS,
        sideOffset,
        padding: collisionPadding,
        growsWhileOpen,
      });
    }

    if (!trigger) return undefined;

    const place = () =>
      placeFloating(element, trigger, {
        side: "bottom",
        align: "end",
        sideOffset,
        alignOffset: CURSOR_OFFSETS.alignOffset,
        collisionPadding,
      });

    place();

    return trackFloating(element, trigger, place);
  };

  return createPortal(
    <div
      ref={position}
      className="ll:pointer-events-none ll:z-[500]"
      style={{ position: "fixed", left: 0, top: 0 }}
    >
      <div
        data-slot="tooltip-content"
        role="tooltip"
        className={cn(
          "ll:bg-black ll:border ll:border-white/50 ll:shadow-[2px_2px_3px_3px_rgba(12,13,13,0.4)] ll:text-popover-foreground ll:z-[500] ll:w-fit ll:max-w-64 ll:rounded-md ll:px-2.5 ll:py-1.5 ll:text-xs ll:leading-4 ll:text-balance",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </div>,
    getLootlogPortalContainer() ?? document.body,
  );
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
