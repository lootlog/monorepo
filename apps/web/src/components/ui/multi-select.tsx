import * as React from "react";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxClear,
  ComboboxContent,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
  ComboboxValue,
} from "@lootlog/ui/components/combobox";
import { Spinner } from "@lootlog/ui/components/spinner";
import { cn } from "cn";
import { useTranslation } from "react-i18next";

const CHIP_CLASS_NAME =
  "inline-flex min-w-0 items-center gap-1 rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 text-xs font-medium text-foreground transition-colors hover:bg-primary/15";

export type MultiSelectOption = {
  label: string;
  value: string;
  content?: React.ReactNode;
};

interface MultiSelectProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "defaultValue" | "onChange"
> {
  options: MultiSelectOption[];
  onValueChange: (value: string[]) => void;
  value: string[];
  placeholder?: string;
  maxCount?: number;
  className?: string;
  commandSearch?: boolean;
  controlledSearch?: boolean;
  onSearchChange?: (value: string) => void;
  searchValue?: string;
  loading?: boolean;
  errorMessage?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  minimumSearchLength?: number;
  disabled?: boolean;
}

const resolveLabels = ({
  placeholder,
  searchPlaceholder,
  emptyMessage,
  defaultPlaceholder,
  defaultSearchPlaceholder,
  defaultEmptyMessage,
}: {
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  defaultPlaceholder: string;
  defaultSearchPlaceholder: string;
  defaultEmptyMessage: string;
}) => ({
  placeholder: placeholder ?? defaultPlaceholder,
  searchPlaceholder: searchPlaceholder ?? defaultSearchPlaceholder,
  emptyMessage: emptyMessage ?? defaultEmptyMessage,
});

const getInputPlaceholder = ({
  hasSelection,
  hasSearch,
  placeholder,
  searchPlaceholder,
}: {
  hasSelection: boolean;
  hasSearch: boolean;
  placeholder: string;
  searchPlaceholder: string;
}) => {
  if (hasSelection) {
    return undefined;
  }

  return hasSearch ? searchPlaceholder : placeholder;
};

const SelectedValueChips = ({
  options,
  maxCount,
}: {
  options: MultiSelectOption[];
  maxCount: number;
}) => {
  const { t } = useTranslation();

  return (
    <ComboboxValue>
      {() => (
        <>
          {options.slice(0, maxCount).map((option) => (
            <ComboboxChip
              key={option.value}
              className={cn(
                CHIP_CLASS_NAME,
                "h-auto [&_[data-slot=combobox-chip-remove]]:size-5",
              )}
              removeLabel={t("common.removeOption", { label: option.label })}
            >
              <span className="max-w-28 truncate">{option.label}</span>
            </ComboboxChip>
          ))}
          {options.length > maxCount ? (
            <span
              className={cn(
                CHIP_CLASS_NAME,
                "border-border bg-transparent text-muted-foreground",
              )}
            >
              +{options.length - maxCount}
            </span>
          ) : null}
        </>
      )}
    </ComboboxValue>
  );
};

const MultiSelectResults = ({
  options,
  loading,
  loadingLabel,
  emptyLabel,
}: {
  options: MultiSelectOption[];
  loading: boolean;
  loadingLabel: string;
  emptyLabel: string;
}) => {
  if (loading) {
    return (
      <div className="flex h-24 items-center justify-center" role="status">
        <Spinner />
        <span className="sr-only">{loadingLabel}</span>
      </div>
    );
  }

  return (
    <>
      {options.length === 0 ? (
        <div
          className="flex min-h-12 items-center justify-center px-4 py-2 text-center text-sm text-muted-foreground"
          role="status"
        >
          {emptyLabel}
        </div>
      ) : null}
      <ComboboxList>
        {options.map((option) => (
          <ComboboxItem key={option.value} value={option.value}>
            {option.content ?? (
              <span className="min-w-0 flex-1 truncate">{option.label}</span>
            )}
          </ComboboxItem>
        ))}
      </ComboboxList>
    </>
  );
};

export const MultiSelect = ({
  options,
  onValueChange,
  value,
  placeholder,
  maxCount = 3,
  commandSearch = false,
  controlledSearch = false,
  onSearchChange,
  searchValue,
  loading = false,
  errorMessage,
  searchPlaceholder,
  emptyMessage,
  minimumSearchLength = 1,
  disabled = false,
  className,
  ...props
}: MultiSelectProps) => {
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);
  const [inputValue, setInputValue] = React.useState(searchValue ?? "");

  const [optionCache, setOptionCache] = React.useState(
    () => new Map<string, MultiSelectOption>(),
  );

  const mergeOptions = () => {
    const currentOptions = new Map(optionCache);

    for (const option of options) {
      currentOptions.set(option.value, option);
    }

    const optionsChanged = Array.from(currentOptions.values()).some(
      (option) => optionCache.get(option.value)?.label !== option.label,
    );

    return { currentOptions, optionsChanged };
  };

  const { currentOptions, optionsChanged } = mergeOptions();

  if (optionsChanged) {
    setOptionCache(currentOptions);
  }

  // oxlint-disable-next-line react-doctor/rerender-state-only-in-handlers -- remembers the previous props so the input resets during render when they change
  const [previousSearch, setPreviousSearch] = React.useState({
    open,
    searchValue,
  });

  const synchronizeSearch = () => {
    if (
      previousSearch.open !== open ||
      previousSearch.searchValue !== searchValue
    ) {
      setPreviousSearch({ open, searchValue });

      if (!open) {
        setInputValue(searchValue ?? "");
      }
    }
  };

  synchronizeSearch();

  const resolvedLabels = resolveLabels({
    placeholder,
    searchPlaceholder,
    emptyMessage,
    defaultPlaceholder: t("common.selectOptions"),
    defaultSearchPlaceholder: t("common.search"),
    defaultEmptyMessage: t("common.noResults"),
  });

  const hasSearch = commandSearch || controlledSearch;

  const shouldPromptForSearch =
    controlledSearch && inputValue.length < minimumSearchLength;

  const visibleOptions = shouldPromptForSearch || errorMessage ? [] : options;

  const selectedOptions = value.map(
    (selectedValue) =>
      currentOptions.get(selectedValue) ?? {
        label: selectedValue,
        value: selectedValue,
      },
  );

  const promptLabel =
    minimumSearchLength > 1
      ? t("common.searchMinimumCharacters", { count: minimumSearchLength })
      : t("common.startTypingToSearch");

  const resultsEmptyLabel = shouldPromptForSearch
    ? promptLabel
    : resolvedLabels.emptyMessage;

  const optionValues = visibleOptions.map((option) => option.value);

  const openCombobox = () => {
    if (!disabled) {
      setOpen(true);
    }
  };

  return (
    <Combobox
      multiple
      value={value}
      onValueChange={(nextValue) => onValueChange(nextValue)}
      open={open}
      onOpenChange={setOpen}
      inputValue={inputValue}
      onInputValueChange={(nextInputValue) => {
        setInputValue(nextInputValue);

        if (controlledSearch) {
          onSearchChange?.(nextInputValue);
        }
      }}
      items={optionValues}
      filteredItems={controlledSearch ? optionValues : undefined}
      itemToStringLabel={(optionValue) =>
        currentOptions.get(optionValue)?.label ?? optionValue
      }
      disabled={disabled}
    >
      <ComboboxChips
        {...props}
        className={cn(
          "group min-h-9 w-full cursor-text rounded-lg border-input bg-background px-2.5 py-1 text-foreground focus-within:ring-2 focus-within:ring-ring aria-disabled:pointer-events-none aria-disabled:opacity-50",
          className,
        )}
        aria-disabled={disabled}
      >
        <SelectedValueChips options={selectedOptions} maxCount={maxCount} />
        <ComboboxChipsInput
          disabled={disabled}
          onClick={openCombobox}
          onFocus={openCombobox}
          placeholder={getInputPlaceholder({
            hasSelection: value.length > 0,
            hasSearch,
            placeholder: resolvedLabels.placeholder,
            searchPlaceholder: resolvedLabels.searchPlaceholder,
          })}
          aria-label={resolvedLabels.searchPlaceholder}
          className="min-w-20"
        />
        {value.length > 0 ? (
          <ComboboxClear disabled={disabled} aria-label={t("common.clear")} />
        ) : null}
        <ComboboxTrigger
          disabled={disabled}
          aria-label={resolvedLabels.placeholder}
        />
      </ComboboxChips>
      <ComboboxContent
        className="min-w-64 max-w-[min(24rem,calc(100vw-2rem))] border-border"
        onWheel={(event) => event.stopPropagation()}
      >
        {errorMessage ? (
          <div role="alert" className="px-3 py-3 text-sm text-destructive">
            {errorMessage}
          </div>
        ) : (
          <MultiSelectResults
            options={visibleOptions}
            loading={loading}
            loadingLabel={t("common.loading")}
            emptyLabel={resultsEmptyLabel}
          />
        )}
      </ComboboxContent>
    </Combobox>
  );
};
