import { Check, ChevronDown, Search } from "lucide-react";
import * as React from "react";
import { cn } from "cn";
import { FloatingPopup } from "./primitives/floating-popup";
import {
  selectGroupLabelClassName,
  selectItemClassName,
  selectPopupClassName,
  selectTriggerClassName,
  selectTriggerStripClassName,
} from "./select";
import { ScrollArea } from "./scroll-area";

export type ComboboxOption = { value: string; label: string };

type ComboboxGroup = {
  value: string;
  label: string;
  items: ComboboxOption[];
};

type ComboboxProps = {
  groups: ComboboxGroup[];
  value: string | undefined;
  onValueChange: (value: string) => void;
  placeholder: string;
  searchPlaceholder: string;
  emptyLabel: string;
  "aria-label": string;
  disabled?: boolean;
  size?: "sm" | "default";
  variant?: "default" | "strip";
  className?: string;
};

const matchesQuery = (label: string, query: string) =>
  label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());

export function Combobox({
  groups,
  value,
  onValueChange,
  placeholder,
  searchPlaceholder,
  emptyLabel,
  "aria-label": ariaLabel,
  disabled = false,
  size = "default",
  variant = "default",
  className,
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [highlightedValue, setHighlightedValue] = React.useState<string>();
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);

  const selected = groups
    .flatMap((group) => group.items)
    .find((option) => option.value === value);

  const listId = React.useId();

  const visibleGroups = groups.flatMap((group) => {
    const items = group.items.filter((option) =>
      matchesQuery(option.label, query),
    );

    return items.length > 0 ? [{ ...group, items }] : [];
  });

  const visibleOptions = visibleGroups.flatMap((group) => group.items);

  const highlighted =
    visibleOptions.find((option) => option.value === highlightedValue) ??
    visibleOptions[0];

  const changeOpen = (next: boolean) => {
    setOpen(next);
    setQuery("");
    setHighlightedValue(next ? value : undefined);
  };

  const select = (option: ComboboxOption) => {
    changeOpen(false);
    onValueChange(option.value);
  };

  const highlightSibling = (step: 1 | -1) => {
    const current = highlighted ? visibleOptions.indexOf(highlighted) : -1;

    const next =
      visibleOptions[
        (current + step + visibleOptions.length) % visibleOptions.length
      ];

    if (!next) return;

    setHighlightedValue(next.value);
    listRef.current
      ?.querySelector(`[data-value="${CSS.escape(next.value)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-controls={listId}
        aria-expanded={open}
        disabled={disabled}
        data-disabled={disabled ? "" : undefined}
        data-popup-open={open ? "" : undefined}
        data-slot="combobox-trigger"
        data-size={size}
        data-variant={variant}
        className={cn(
          selectTriggerClassName,
          variant === "strip" && selectTriggerStripClassName,
          className,
        )}
        onClick={() => changeOpen(!open)}
      >
        <span data-placeholder={selected ? undefined : ""}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown className="ll:size-3.5 ll:opacity-70" />
      </button>
      <FloatingPopup
        open={open}
        getAnchor={() => triggerRef.current}
        getTrigger={() => triggerRef.current}
        onDismiss={() => changeOpen(false)}
        positionerClassName="ll:z-[500] ll:min-w-[var(--anchor-width)]"
        side="bottom"
        align="start"
        sideOffset={4}
        collisionPadding={8}
        initialFocus={inputRef}
        data-slot="combobox-content"
        className={cn(
          selectPopupClassName,
          "ll:flex ll:w-[max(var(--anchor-width),12rem)] ll:max-w-[var(--available-width)] ll:flex-col ll:overflow-hidden ll:outline-none",
        )}
      >
        <div className="ll:relative ll:shrink-0 ll:border-0 ll:border-b ll:border-solid ll:border-border ll:p-1">
          <Search
            className="ll:pointer-events-none ll:absolute ll:start-2.5 ll:top-1/2 ll:size-3.5 ll:-translate-y-1/2 ll:text-muted-foreground"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            data-slot="combobox-input"
            autoComplete="off"
            spellCheck={false}
            placeholder={searchPlaceholder}
            value={query}
            className="ll:flex ll:h-6 ll:w-full ll:min-w-0 ll:rounded-sm ll:border ll:border-transparent ll:bg-transparent ll:ps-6 ll:pe-2 ll:text-[11px] ll:text-foreground ll:outline-none ll:placeholder:text-muted-foreground ll:focus-visible:border-ring"
            onMouseDown={(event) => event.stopPropagation()}
            onChange={(event) => {
              setQuery(event.currentTarget.value);
              setHighlightedValue(undefined);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;

              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                highlightSibling(event.key === "ArrowDown" ? 1 : -1);
              } else if (event.key === "Enter" && highlighted) {
                event.preventDefault();
                select(highlighted);
              }
            }}
          />
        </div>
        {visibleOptions.length === 0 ? (
          <div
            data-slot="combobox-empty"
            className="ll:px-2 ll:py-2 ll:text-[11px] ll:text-muted-foreground"
          >
            {emptyLabel}
          </div>
        ) : (
          <ScrollArea className="ll:max-h-[min(16rem,var(--available-height))] ll:overscroll-contain">
            <div
              ref={listRef}
              role="listbox"
              id={listId}
              data-slot="combobox-list"
              className="ll:flex ll:w-full ll:flex-col ll:p-1"
            >
              {visibleGroups.map((group) => (
                <div key={group.value} role="group" data-slot="combobox-group">
                  <div
                    data-slot="combobox-label"
                    className={selectGroupLabelClassName}
                  >
                    {group.label}
                  </div>
                  {group.items.map((option) => (
                    <div
                      key={option.value}
                      role="option"
                      tabIndex={-1}
                      aria-selected={option.value === value}
                      data-value={option.value}
                      data-highlighted={option === highlighted ? "" : undefined}
                      data-slot="combobox-item"
                      className={selectItemClassName}
                      onMouseMove={() => setHighlightedValue(option.value)}
                      onClick={() => select(option)}
                    >
                      <span className="ll:flex ll:min-w-0 ll:items-center ll:gap-1.5 ll:truncate">
                        {option.label}
                      </span>
                      {option.value === value ? (
                        <span className="ll:absolute ll:right-2 ll:flex ll:size-3.5 ll:items-center ll:justify-center">
                          <Check className="ll:size-3.5" />
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </FloatingPopup>
    </>
  );
}
