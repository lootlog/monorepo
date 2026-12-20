import { Button } from "@lootlog/ui/components/button";
import {
  ComboboxChipsInput,
  ComboboxClear,
  ComboboxTrigger,
  type useComboboxAnchor,
} from "@lootlog/ui/components/combobox";
import { useInFilterBar } from "@lootlog/ui/components/filter-bar-context";
import { FilterChipTrigger } from "@lootlog/ui/components/filter-chip-trigger";
import {
  INLINE_SEARCH_INPUT_CLASS,
  InlineSearchField,
} from "@lootlog/ui/components/inline-search-field";
import { cn } from "cn";
import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";

const MAX_VALUE_LENGTH = 30;

type ActorNameSelectorTriggerProps = {
  anchor: ReturnType<typeof useComboboxAnchor>;
  inline: boolean;
  value: string;
  placeholder: string;
  label?: string;
  className?: string;
  onClear?: () => void;
};

export function ActorNameSelectorTrigger({
  anchor,
  inline,
  value,
  placeholder,
  label,
  className,
  onClear,
}: ActorNameSelectorTriggerProps) {
  const { t } = useTranslation();
  const inFilterBar = useInFilterBar();

  if (inline) {
    return (
      <InlineSearchField
        ref={anchor}
        clearLabel={t("common.clear")}
        onClear={onClear}
        className={className}
      >
        <ComboboxChipsInput
          type="search"
          aria-label={placeholder}
          placeholder={placeholder}
          className={INLINE_SEARCH_INPUT_CLASS}
        />
      </InlineSearchField>
    );
  }

  if (inFilterBar && label) {
    return (
      <ComboboxTrigger
        render={
          <FilterChipTrigger
            icon={Search}
            label={label}
            value={value || undefined}
            active={Boolean(value)}
          />
        }
      />
    );
  }

  const shownValue =
    value.length > MAX_VALUE_LENGTH
      ? `${value.slice(0, MAX_VALUE_LENGTH)}...`
      : value || placeholder;

  return (
    <div className={cn("relative", className)}>
      <ComboboxTrigger
        render={<Button variant="outline" size="lg" />}
        aria-label={placeholder}
        className={cn("w-full justify-between gap-2", value && "pr-10")}
      >
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-left",
            !value && "text-muted-foreground",
          )}
        >
          {shownValue}
        </span>
      </ComboboxTrigger>
      {Boolean(value) && (
        <ComboboxClear
          tabIndex={0}
          aria-label={t("common.clear")}
          className="absolute right-8 top-1/2 -translate-y-1/2"
        />
      )}
    </div>
  );
}
