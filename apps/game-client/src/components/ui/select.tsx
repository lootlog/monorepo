import { Check, ChevronDown } from "lucide-react";
import * as React from "react";
import { cn } from "cn";
import {
  FloatingPopup,
  type FloatingPopupProps,
} from "./primitives/floating-popup";
import { focusRovingItem, rovingItemProps } from "./primitives/roving";
import { applyRefs } from "./primitives/slot";

type SelectItemData = { label: React.ReactNode; value: string };

type SelectState = {
  open: boolean;
  disabled: boolean;
  value: string | undefined;
  items: SelectItemData[];
  listId: string;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  setOpen: (open: boolean) => void;
  select: (value: string) => void;
};

const SelectContext = React.createContext<SelectState | null>(null);

const useSelect = () => {
  const select = React.useContext(SelectContext);

  if (!select) throw new Error("Select parts must be inside <Select>");

  return select;
};

type SelectProps<Value extends string> = {
  value?: Value;
  onValueChange?: (value: Value) => void;
  open?: boolean;
  disabled?: boolean;
  children?: React.ReactNode;
};

function Select<Value extends string>({
  children,
  value,
  onValueChange,
  open,
  disabled = false,
}: SelectProps<Value>) {
  const [ownOpen, setOwnOpen] = React.useState(false);
  const listId = React.useId();
  const triggerRef = React.useRef<HTMLButtonElement>(null);

  return (
    <SelectContext.Provider
      // oxlint-disable-next-line react-doctor/jsx-no-constructed-context-values -- Vite React Compiler caches this object by its fields (vite.shared.ts enables compiler: true).
      value={{
        open: open ?? ownOpen,
        disabled,
        value,
        items: getSelectItems(children),
        listId,
        triggerRef,
        setOpen: setOwnOpen,
        select: (next) => {
          setOwnOpen(false);

          if (next === value) return;

          // SAFETY: every option rendered inside this select carries one of its Value items.
          onValueChange?.(next as Value);
        },
      }}
    >
      {children}
    </SelectContext.Provider>
  );
}

function SelectValue({ placeholder }: { placeholder?: React.ReactNode }) {
  const { items, value } = useSelect();
  const selected = items.find((item) => item.value === value);

  return (
    <span data-placeholder={value === undefined ? "" : undefined}>
      {selected?.label ?? value ?? placeholder}
    </span>
  );
}

export const selectTriggerClassName =
  "ll:flex ll:w-full ll:min-w-0 ll:items-center ll:justify-between ll:gap-1.5 ll:whitespace-nowrap ll:rounded-sm ll:border ll:border-input ll:bg-input/30 ll:text-[13px] ll:text-foreground ll:outline-none ll:transition-[color,box-shadow,background-color,border-color] ll:hover:bg-accent ll:hover:text-accent-foreground ll:focus-visible:border-ring ll:focus-visible:ring-[3px] ll:focus-visible:ring-ring/50 ll:data-[popup-open]:border-ring ll:data-[popup-open]:ring-[3px] ll:data-[popup-open]:ring-ring/50 ll:data-[disabled]:cursor-not-allowed ll:data-[disabled]:opacity-50 ll:pt-px ll:data-[size=default]:h-8 ll:data-[size=default]:px-2 ll:data-[size=sm]:h-7 ll:data-[size=sm]:px-1.5 ll:data-[size=sm]:text-xs ll:[&>span]:min-w-0 ll:[&>span]:flex ll:[&>span]:items-center ll:[&>span]:gap-1.5 ll:[&>span]:truncate ll:[&>span]:text-left ll:[&>span[data-placeholder]]:text-muted-foreground ll:[&_svg]:pointer-events-none ll:[&_svg]:shrink-0 ll:[&_svg:not([class*=text-])]:text-muted-foreground ll-custom-cursor-pointer";

export const selectPopupClassName =
  "ll:z-[500] ll:max-h-[var(--available-height)] ll:min-w-[8rem] ll:overflow-y-auto ll:overflow-x-hidden ll:rounded-md ll:bg-black ll:border ll:border-white/50 ll:shadow-[2px_2px_3px_3px_rgba(12,13,13,0.4)] ll:text-popover-foreground ll:origin-[var(--transform-origin)] ll:animate-in ll:fade-in-0 ll:zoom-in-95 ll:data-[ending-style]:animate-out ll:data-[ending-style]:fade-out-0 ll:data-[ending-style]:zoom-out-95 ll:data-[side=bottom]:slide-in-from-top-2 ll:data-[side=left]:slide-in-from-right-2 ll:data-[side=right]:slide-in-from-left-2 ll:data-[side=top]:slide-in-from-bottom-2";

export const selectItemClassName =
  "ll:relative ll:flex ll:min-h-7 ll:w-full ll:select-none ll:items-center ll:gap-1.5 ll:rounded-sm ll:py-1 ll:pl-2 ll:pr-7 ll:text-xs ll:text-popover-foreground ll:outline-none ll:transition-colors ll:data-[highlighted]:bg-primary/15 ll:data-[highlighted]:text-foreground ll:data-[disabled]:pointer-events-none ll:data-[disabled]:opacity-50 ll:[&_svg]:pointer-events-none ll:[&_svg]:shrink-0 ll:[&_svg:not([class*=text-])]:text-muted-foreground ll-custom-cursor-pointer";

export const selectGroupLabelClassName =
  "ll:px-2 ll:py-1.5 ll:text-xs ll:text-muted-foreground";

export const selectTriggerStripClassName =
  "ll:data-[size=sm]:h-[30px] ll:rounded-none ll:border-x-0 ll:border-y ll:border-separator ll:bg-black/20 ll:hover:bg-black/30 ll:hover:text-foreground ll:focus-visible:border-separator ll:focus-visible:ring-0 ll:focus-visible:outline-2 ll:focus-visible:-outline-offset-2 ll:focus-visible:outline-ring ll:data-[popup-open]:border-separator ll:data-[popup-open]:ring-0 ll:data-[popup-open]:bg-black/30";

type SelectTriggerProps = React.ComponentProps<"button"> & {
  size?: "sm" | "default";
  variant?: "default" | "strip";
};

const SelectTrigger = ({
  className,
  children,
  size = "default",
  variant = "default",
  ref,
  onClick,
  onKeyDown,
  ...props
}: SelectTriggerProps) => {
  const select = useSelect();

  return (
    <button
      ref={(element) => applyRefs<HTMLElement>(element, ref, select.triggerRef)}
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      aria-controls={select.listId}
      aria-expanded={select.open}
      disabled={select.disabled}
      data-disabled={select.disabled ? "" : undefined}
      data-popup-open={select.open ? "" : undefined}
      data-slot="select-trigger"
      data-size={size}
      data-variant={variant}
      className={cn(
        selectTriggerClassName,
        "ll:mobile:min-h-10",
        variant === "strip" && selectTriggerStripClassName,
        className,
      )}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        select.setOpen(!select.open);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);

        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          select.setOpen(true);
        }
      }}
    >
      {children}
      <ChevronDown className="ll:size-3.5 ll:opacity-70" />
    </button>
  );
};

const OPTION_SELECTOR = '[role="option"]:not([data-disabled])';

type SelectContentProps = Omit<
  FloatingPopupProps,
  "open" | "getAnchor" | "getTrigger" | "onDismiss" | "positionerClassName"
>;

const SelectContent = ({
  children,
  className,
  collisionPadding = 8,
  ref,
  onKeyDown,
  ...props
}: SelectContentProps) => {
  const select = useSelect();
  const popupRef = React.useRef<HTMLDivElement>(null);

  return (
    <FloatingPopup
      ref={(element) => applyRefs(element, ref, popupRef)}
      open={select.open}
      getAnchor={() => select.triggerRef.current}
      getTrigger={() => select.triggerRef.current}
      onDismiss={() => select.setOpen(false)}
      positionerClassName="ll:z-[500] ll:min-w-[var(--anchor-width)]"
      collisionPadding={collisionPadding}
      initialFocus={() =>
        popupRef.current?.querySelector<HTMLElement>(
          '[role="option"][aria-selected="true"]',
        ) ?? popupRef.current?.querySelector<HTMLElement>(OPTION_SELECTOR)
      }
      role="listbox"
      id={select.listId}
      data-slot="select-content"
      className={cn(
        selectPopupClassName,
        "ll:data-[side=bottom]:translate-y-1 ll:data-[side=left]:-translate-x-1 ll:data-[side=right]:translate-x-1 ll:data-[side=top]:-translate-y-1 ll:min-w-[var(--anchor-width)] ll:outline-none",
        className,
      )}
      {...props}
      onKeyDown={(event) => {
        onKeyDown?.(event);

        if (!event.defaultPrevented) focusRovingItem(event, OPTION_SELECTOR);
      }}
    >
      <div className="ll:flex ll:w-full ll:min-w-[var(--anchor-width)] ll:flex-col ll:p-1">
        {children}
      </div>
    </FloatingPopup>
  );
};

type SelectItemProps = Omit<React.ComponentProps<"div">, "value"> & {
  value: string;
  disabled?: boolean;
};

const SelectItem = ({
  className,
  children,
  value,
  disabled,
  ...props
}: SelectItemProps) => {
  const select = useSelect();
  const selected = select.value === value;

  return (
    <div
      role="option"
      aria-selected={selected}
      aria-disabled={disabled || undefined}
      data-selected={selected ? "" : undefined}
      data-disabled={disabled ? "" : undefined}
      className={cn(selectItemClassName, className)}
      {...rovingItemProps}
      {...props}
      onClick={() => {
        if (!disabled) select.select(value);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          event.currentTarget.click();
        }
      }}
    >
      <span className="ll:flex ll:min-w-0 ll:items-center ll:gap-1.5 ll:truncate">
        {children}
      </span>
      {selected ? (
        <span className="ll:absolute ll:right-2 ll:flex ll:size-3.5 ll:items-center ll:justify-center">
          <Check className="ll:size-3.5" />
        </span>
      ) : null}
    </div>
  );
};

function getSelectItems(children: React.ReactNode) {
  const items: SelectItemData[] = [];

  const visit = (node: React.ReactNode) => {
    React.Children.forEach(node, (child) => {
      if (
        !React.isValidElement<{ children?: React.ReactNode; value?: string }>(
          child,
        )
      ) {
        return;
      }

      if (child.type === SelectItem && child.props.value !== undefined) {
        items.push({ label: child.props.children, value: child.props.value });

        return;
      }

      visit(child.props.children);
    });
  };

  visit(children);

  return items;
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue };
