import * as React from "react";
import { cn } from "cn";
import type { FloatingAnchor } from "./primitives/floating";
import {
  FloatingPopup,
  type FloatingPopupProps,
} from "./primitives/floating-popup";
import type { OpenChangeHandler } from "./primitives/open-change";
import { focusRovingItem, rovingItemProps } from "./primitives/roving";
import { Slot, type SlotProps } from "./primitives/slot";

const LONG_PRESS_MS = 500;

const CURSOR_SIDE_OFFSET = -5;

const CURSOR_ALIGN_OFFSET = 2;

const MENU_ITEM_SELECTOR = '[role="menuitem"]:not([data-disabled])';

type MenuPoint = { clientX: number; clientY: number };

type MenuState = {
  open: boolean;
  getAnchor: () => FloatingAnchor | null;
  setOpen: (open: boolean, event: Event, point?: MenuPoint) => void;
};

const MenuContext = React.createContext<MenuState | null>(null);

const useMenu = () => {
  const menu = React.useContext(MenuContext);

  if (!menu) throw new Error("Menu parts must be inside <ContextMenu>");

  return menu;
};

type ContextMenuProps = {
  open?: boolean;
  onOpenChange?: OpenChangeHandler;
  children?: React.ReactNode;
};

const ContextMenu = ({ open, onOpenChange, children }: ContextMenuProps) => {
  const [ownOpen, setOwnOpen] = React.useState(false);
  const [point, setPoint] = React.useState({ x: 0, y: 0 });

  const setOpen = (next: boolean, event: Event, pressed?: MenuPoint) => {
    if (next && pressed) {
      setPoint({ x: pressed.clientX, y: pressed.clientY });
    }

    setOwnOpen(next);
    onOpenChange?.(next, {
      reason: next ? "trigger-press" : "item-press",
      event,
      cancel: () => {},
    });
  };

  return (
    <MenuContext.Provider
      // oxlint-disable-next-line react-doctor/jsx-no-constructed-context-values -- Vite React Compiler caches this object by its fields (vite.shared.ts enables compiler: true).
      value={{
        open: open ?? ownOpen,
        getAnchor: () => {
          const { x, y } = point;

          return {
            getBoundingClientRect: () => ({
              left: x,
              top: y,
              right: x,
              bottom: y,
              width: 0,
              height: 0,
            }),
          };
        },
        setOpen,
      }}
    >
      {children}
    </MenuContext.Provider>
  );
};

export type ContextMenuTriggerEvent<
  Event extends React.SyntheticEvent<HTMLElement>,
> = Event & { preventMenu: () => void };

type ContextMenuTriggerProps = Omit<
  React.ComponentProps<"div">,
  "onContextMenu" | "onTouchStart"
> & {
  asChild?: boolean;
  onContextMenu?: (
    event: ContextMenuTriggerEvent<React.MouseEvent<HTMLElement>>,
  ) => void;
  onTouchStart?: (
    event: ContextMenuTriggerEvent<React.TouchEvent<HTMLElement>>,
  ) => void;
};

const allowsMenu = <Event extends React.SyntheticEvent<HTMLElement>>(
  event: Event,
  handler: ((event: ContextMenuTriggerEvent<Event>) => void) | undefined,
) => {
  let allowed = true;

  handler?.(
    Object.assign(event, {
      preventMenu: () => {
        allowed = false;
      },
    }),
  );

  return allowed;
};

const ContextMenuTrigger = ({
  asChild,
  children,
  onContextMenu,
  onTouchStart,
  ...props
}: ContextMenuTriggerProps) => {
  const { setOpen } = useMenu();
  const longPressRef = React.useRef<number>(null);

  const cancelLongPress = () => {
    if (longPressRef.current !== null) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  };

  const triggerProps = {
    ...props,
    onContextMenu: (event: React.MouseEvent<HTMLElement>) => {
      cancelLongPress();

      if (!allowsMenu(event, onContextMenu)) return;

      event.preventDefault();
      setOpen(true, event.nativeEvent, event);
    },
    onTouchStart: (event: React.TouchEvent<HTMLElement>) => {
      cancelLongPress();

      if (!allowsMenu(event, onTouchStart)) return;

      const nativeEvent = event.nativeEvent;
      const touch = event.touches[0];

      longPressRef.current = window.setTimeout(() => {
        longPressRef.current = null;
        setOpen(true, nativeEvent, touch);
      }, LONG_PRESS_MS);
    },
    onTouchMove: cancelLongPress,
    onTouchEnd: cancelLongPress,
    onTouchCancel: cancelLongPress,
  };

  if (asChild && React.isValidElement<SlotProps>(children)) {
    return <Slot element={children} {...triggerProps} />;
  }

  return <div {...triggerProps}>{children}</div>;
};

type ContextMenuContentProps = Omit<
  FloatingPopupProps,
  "open" | "getAnchor" | "getTrigger" | "onDismiss" | "positionerClassName"
>;

const ContextMenuContent = ({
  className,
  collisionPadding = 8,
  children,
  onKeyDown,
  ...props
}: ContextMenuContentProps) => {
  const menu = useMenu();

  return (
    <FloatingPopup
      open={menu.open}
      getAnchor={menu.getAnchor}
      onDismiss={(_reason, event) => menu.setOpen(false, event)}
      positionerClassName="ll:z-[500]"
      side="bottom"
      align="start"
      sideOffset={CURSOR_SIDE_OFFSET}
      alignOffset={CURSOR_ALIGN_OFFSET}
      collisionPadding={collisionPadding}
      initialFocus={() => null}
      role="menu"
      className={cn(
        "ll-action-menu ll:z-[500] ll:max-h-[var(--available-height)] ll:min-w-32 ll:overflow-y-auto ll:overflow-x-hidden ll:rounded-lg ll:bg-black ll:border ll:border-white/50 ll:shadow-[2px_2px_3px_3px_rgba(12,13,13,0.4)] ll:p-0 ll:text-popover-foreground ll:animate-in ll:fade-in-0 ll:zoom-in-95 ll:data-[ending-style]:animate-out ll:data-[ending-style]:fade-out-0 ll:data-[ending-style]:zoom-out-95 ll:data-[side=bottom]:slide-in-from-top-2 ll:data-[side=left]:slide-in-from-right-2 ll:data-[side=right]:slide-in-from-left-2 ll:data-[side=top]:slide-in-from-bottom-2 ll:origin-[var(--transform-origin)] ll:flex ll:flex-col ll:gap-0 ll:text-xs ll:outline-none",
        className,
      )}
      {...props}
      onKeyDown={(event) => {
        onKeyDown?.(event);

        if (!event.defaultPrevented) focusRovingItem(event, MENU_ITEM_SELECTOR);
      }}
    >
      {children}
    </FloatingPopup>
  );
};

const contextMenuItemClassName =
  "ll-action-menu-item ll:relative ll:flex ll-custom-cursor-pointer ll:select-none ll:items-center ll:rounded-none ll:outline-none ll:data-[disabled]:pointer-events-none ll:data-[disabled]:opacity-50 ll:text-popover-foreground ll:data-[highlighted]:bg-muted ll:hover:bg-muted ll:focus-visible:bg-muted ll:text-[11px] ll:font-semibold ll:border-0 ll:min-h-6 ll:py-1.5 ll:px-2";

const activateOnKey = (event: React.KeyboardEvent<HTMLElement>) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    event.currentTarget.click();
  }
};

type ContextMenuItemProps = Omit<React.ComponentProps<"div">, "onSelect"> & {
  disabled?: boolean;
  inset?: boolean;
  onSelect?: React.MouseEventHandler<HTMLElement>;
};

const ContextMenuItem = ({
  className,
  disabled,
  inset,
  onClick,
  onSelect,
  ...props
}: ContextMenuItemProps) => {
  const menu = useMenu();

  return (
    <div
      role="menuitem"
      aria-disabled={disabled || undefined}
      data-disabled={disabled ? "" : undefined}
      className={cn(contextMenuItemClassName, inset && "ll:pl-8", className)}
      {...rovingItemProps}
      {...props}
      onKeyDown={activateOnKey}
      onClick={(event) => {
        if (disabled) return;

        onClick?.(event);
        onSelect?.(event);

        if (!event.defaultPrevented) menu.setOpen(false, event.nativeEvent);
      }}
    />
  );
};

const openContextMenuFrom = (element: HTMLElement) => {
  const rect = element.getBoundingClientRect();

  element.dispatchEvent(
    new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: rect.left,
      clientY: rect.bottom,
    }),
  );
};

const openContextMenuOnKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
  if (event.target !== event.currentTarget) return;

  if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10"))
    return;
  event.preventDefault();
  openContextMenuFrom(event.currentTarget);
};

export {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  openContextMenuOnKeyDown,
};
