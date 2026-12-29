import { useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CircleAlert, Search, SearchX, X, type LucideIcon } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@lootlog/ui/components/combobox";
import { EmptyMedia } from "@lootlog/ui/components/empty";
import {
  InputGroupAddon,
  InputGroupButton,
} from "@lootlog/ui/components/input-group";
import { Spinner } from "@lootlog/ui/components/spinner";
import { cn } from "cn";
import { FilterChipButton } from "@lootlog/ui/components/filter-chip-button";
import { ThemeInteractiveFrame } from "@/themes/adapters";

export type SearchComboboxOption = {
  value: string;
  label: string;
  description?: ReactNode;
  meta?: ReactNode;
  icon?: ReactNode;
};

type SearchComboboxProps = {
  options: SearchComboboxOption[];
  selected: string[];
  onSelectedChange: (values: string[]) => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  placeholder: string;
  searchPlaceholder: string;
  errorMessage?: string;
  loading?: boolean;
  minimumSearchLength?: number;
  promptIcon: LucideIcon;
};

const getTriggerLabel = ({
  selected,
  placeholder,
  selectedCountLabel,
}: {
  selected: string[];
  placeholder: string;
  selectedCountLabel: string;
}) => {
  const [first] = selected;

  if (selected.length > 1) return selectedCountLabel;

  return first ?? placeholder;
};

export const SearchCombobox = ({
  options,
  selected,
  onSelectedChange,
  searchValue,
  onSearchChange,
  placeholder,
  searchPlaceholder,
  errorMessage,
  loading = false,
  minimumSearchLength = 1,
  promptIcon: PromptIcon,
}: SearchComboboxProps) => {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  const trimmedSearch = searchValue.trim();
  const meetsMinimumLength = trimmedSearch.length >= minimumSearchLength;
  const isSearching = loading && meetsMinimumLength;
  const error = meetsMinimumLength && !loading ? errorMessage : undefined;

  const visibleOptions =
    meetsMinimumLength && !loading && !error ? options : [];

  const itemValues = visibleOptions.map((option) => option.value);
  const labels = new Map(options.map((option) => [option.value, option.label]));
  const hasSelection = selected.length > 0;

  const triggerLabel = getTriggerLabel({
    selected,
    placeholder,
    selectedCountLabel: t("ui.searchCombobox.selectedCount", {
      count: selected.length,
    }),
  });

  const statusLabel = () => {
    if (!meetsMinimumLength) {
      return minimumSearchLength > 1
        ? t("common.searchMinimumCharacters", { count: minimumSearchLength })
        : t("common.startTypingToSearch");
    }

    if (isSearching) return t("ui.searchCombobox.searching");

    return error ?? t("common.noResults");
  };

  const StatusIcon = error
    ? CircleAlert
    : meetsMinimumLength
      ? SearchX
      : PromptIcon;

  return (
    <div className="flex flex-col gap-2">
      <Combobox
        multiple
        value={selected}
        items={itemValues}
        filteredItems={itemValues}
        inputValue={searchValue}
        onInputValueChange={(nextValue, details) => {
          if (details.reason === "input-change") onSearchChange(nextValue);
        }}
        onValueChange={(nextValues) => onSelectedChange(nextValues)}
        itemToStringLabel={(value) => labels.get(value) ?? value}
      >
        <div
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          <ThemeInteractiveFrame isHovered={isHovered} isActive={hasSelection}>
            <ComboboxTrigger
              render={<Button variant="ghost" />}
              aria-label={placeholder}
              className="w-full justify-between gap-2 bg-foreground/[0.07] px-3 font-normal hover:bg-foreground/10 hover:text-foreground dark:hover:bg-foreground/10 data-popup-open:bg-primary/10"
            >
              <Search
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span
                className={cn(
                  "min-w-0 flex-1 truncate text-left",
                  !hasSelection && "text-muted-foreground",
                )}
              >
                {triggerLabel}
              </span>
            </ComboboxTrigger>
          </ThemeInteractiveFrame>
        </div>
        <ComboboxContent
          className="flex w-(--anchor-width) min-w-[min(18rem,var(--available-width))] max-w-[min(24rem,var(--available-width))] flex-col"
          align="start"
          onWheel={(event) => event.stopPropagation()}
        >
          <div className="shrink-0 p-2 pb-1">
            <ComboboxInput
              ref={inputRef}
              showTrigger={false}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
            >
              <InputGroupAddon>
                <Search aria-hidden="true" />
              </InputGroupAddon>
              {searchValue && (
                <InputGroupButton
                  size="icon-xs"
                  aria-label={t("loots.searchBar.clear")}
                  onClick={() => {
                    onSearchChange("");
                    inputRef.current?.focus();
                  }}
                >
                  <X aria-hidden="true" />
                </InputGroupButton>
              )}
            </ComboboxInput>
          </div>
          <ComboboxEmpty className="flex min-h-0 overflow-y-auto p-0">
            <div className="flex min-h-28 flex-col items-center justify-center gap-2 px-4 py-3 text-balance">
              <EmptyMedia
                variant="icon"
                aria-hidden="true"
                className={cn(
                  "mb-0 size-9",
                  error && "bg-destructive/10 text-destructive",
                )}
              >
                {isSearching ? <Spinner className="size-5" /> : <StatusIcon />}
              </EmptyMedia>
              <span className={cn(error && "text-destructive")}>
                {statusLabel()}
              </span>
            </div>
          </ComboboxEmpty>
          <ComboboxList className="min-h-0 p-1.5">
            {visibleOptions.map((option) => (
              <ComboboxItem
                key={option.value}
                value={option.value}
                className="min-h-13 gap-2.5 py-1.5 pl-2 data-selected:bg-primary/10"
              >
                {option.icon ? (
                  <span
                    aria-hidden="true"
                    className="flex w-10 shrink-0 items-center justify-center"
                  >
                    {option.icon}
                  </span>
                ) : null}
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
                  <span className="wrap-anywhere text-sm/5 font-medium">
                    {option.label}
                  </span>
                  {(option.description || option.meta) && (
                    <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">{option.description}</span>
                      {option.meta && (
                        <span className="shrink-0 tabular-nums">
                          {option.meta}
                        </span>
                      )}
                    </span>
                  )}
                </span>
              </ComboboxItem>
            ))}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      {hasSelection ? (
        <ul className="flex flex-wrap gap-1.5" aria-label={placeholder}>
          {selected.map((value) => {
            const label = labels.get(value) ?? value;

            return (
              <li key={value} className="min-w-0 max-w-full">
                <FilterChipButton
                  removeLabel={t("common.removeOption", { label })}
                  onRemove={() =>
                    onSelectedChange(selected.filter((item) => item !== value))
                  }
                >
                  {label}
                </FilterChipButton>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
};
