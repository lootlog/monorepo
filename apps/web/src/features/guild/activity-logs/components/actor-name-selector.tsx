import { useTranslation } from "react-i18next";
import { useState } from "react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from "@lootlog/ui/components/combobox";
import {
  INLINE_SEARCH_SUGGESTION_CLASS,
  InlineSearchSuggestions,
} from "@/components/common/inline-search-suggestions";
import { ActorNameSelectorTrigger } from "./actor-name-selector-trigger";

interface ActorNameSelectorProps {
  value: string;
  suggestions: string[];
  onValueChange: (value: string) => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  placeholder: string;
  label?: string;
  inline?: boolean;
  className?: string;
}

export function ActorNameSelector({
  value,
  suggestions,
  onValueChange,
  searchValue,
  onSearchChange,
  placeholder,
  inline = false,
  label,
  className,
}: ActorNameSelectorProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const anchor = useComboboxAnchor();
  const customValue = searchValue.trim();

  const showCustomOption =
    customValue !== "" &&
    !suggestions.some(
      (suggestion) => suggestion.toLowerCase() === customValue.toLowerCase(),
    );

  const items = showCustomOption ? [...suggestions, customValue] : suggestions;

  const clear = () => {
    onValueChange("");
    onSearchChange("");
  };

  const suggestionsList = (
    <>
      <ComboboxEmpty>
        {customValue
          ? t("activityLogs.filters.suggestions.empty")
          : t("activityLogs.filters.suggestions.hint")}
      </ComboboxEmpty>
      <ComboboxList>
        {items.map((suggestion) => (
          <ComboboxItem
            key={suggestion}
            value={suggestion}
            className={inline ? INLINE_SEARCH_SUGGESTION_CLASS : undefined}
          >
            {showCustomOption && suggestion === customValue
              ? t("activityLogs.filters.suggestions.useCustom", {
                  value: customValue,
                })
              : suggestion}
          </ComboboxItem>
        ))}
      </ComboboxList>
    </>
  );

  return (
    <Combobox
      value={value || null}
      items={items}
      filteredItems={items}
      open={open}
      onOpenChange={setOpen}
      inputValue={searchValue}
      onInputValueChange={(nextValue, details) => {
        if (details.reason === "input-change") onSearchChange(nextValue);
      }}
      onValueChange={(nextValue) => {
        onValueChange(nextValue ?? "");
        onSearchChange(nextValue ?? "");
        setOpen(false);
      }}
    >
      <ActorNameSelectorTrigger
        anchor={anchor}
        inline={inline}
        value={value}
        placeholder={placeholder}
        label={label}
        className={className}
        onClear={searchValue ? clear : undefined}
      />
      {inline ? (
        <InlineSearchSuggestions anchor={anchor}>
          {suggestionsList}
        </InlineSearchSuggestions>
      ) : (
        <ComboboxContent align="start" className="w-[250px]">
          <ComboboxInput
            showTrigger={false}
            placeholder={t("activityLogs.filters.suggestions.inputPlaceholder")}
            aria-label={t("activityLogs.filters.suggestions.inputPlaceholder")}
          />
          {suggestionsList}
        </ComboboxContent>
      )}
    </Combobox>
  );
}
