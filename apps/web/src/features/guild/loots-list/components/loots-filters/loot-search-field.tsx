import {
  Combobox,
  ComboboxChipsInput,
  ComboboxGroup,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  useComboboxAnchor,
} from "@lootlog/ui/components/combobox";
import { useState } from "react";
import { cn } from "cn";
import {
  INLINE_SEARCH_INPUT_CLASS,
  InlineSearchField,
} from "@lootlog/ui/components/inline-search-field";
import {
  INLINE_SEARCH_SUGGESTION_CLASS,
  InlineSearchSuggestions,
} from "@/components/common/inline-search-suggestions";
import {
  LIST_GROUP_HEADING_CLASS,
  LIST_TILE_INSET_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { LootSearchHitContent } from "./loot-search-hit-content";
import {
  type LootSearchSuggestion,
  getLootSearchStatusKey,
  getLootSearchSuggestionGroups,
} from "./loot-search-suggestions";
import { useLootSearchCommand } from "./use-loot-search-command";

export const LootSearchField = () => {
  const [open, setOpen] = useState(false);
  const anchor = useComboboxAnchor();

  const command = useLootSearchCommand({ open, onOpenChange: setOpen });

  const {
    t,
    searchQuery,
    setSearchQuery,
    trimmedSearch,
    canSearchDirectly,
    handleDirectSearch,
  } = command;

  const groups = getLootSearchSuggestionGroups(command);

  const directSuggestion: LootSearchSuggestion | null = canSearchDirectly
    ? {
        value: "direct-search",
        hit: { kind: "direct", term: trimmedSearch },
        select: handleDirectSearch,
      }
    : null;

  const suggestions = [
    ...(directSuggestion ? [directSuggestion] : []),
    ...groups.flatMap((group) => group.suggestions),
  ];

  const values = suggestions.map((suggestion) => suggestion.value);
  const statusKey = getLootSearchStatusKey(command);
  const status = statusKey ? t(statusKey) : null;

  return (
    <Combobox
      value={null}
      items={values}
      filteredItems={values}
      autoHighlight
      open={open && trimmedSearch !== ""}
      onOpenChange={setOpen}
      inputValue={searchQuery}
      onInputValueChange={(nextValue, details) => {
        if (details.reason === "input-change") setSearchQuery(nextValue);
      }}
      onValueChange={(value) =>
        suggestions.find((suggestion) => suggestion.value === value)?.select()
      }
    >
      <InlineSearchField
        ref={anchor}
        clearLabel={t("loots.searchBar.clear")}
        onClear={searchQuery ? () => setSearchQuery("") : undefined}
      >
        <ComboboxChipsInput
          type="search"
          aria-label={t("loots.searchBar.label")}
          placeholder={t("loots.searchBar.placeholder")}
          className={INLINE_SEARCH_INPUT_CLASS}
        />
      </InlineSearchField>
      <InlineSearchSuggestions anchor={anchor}>
        <ComboboxList className="max-h-[min(60dvh,30rem)]">
          {directSuggestion && (
            <ComboboxItem
              value={directSuggestion.value}
              className={INLINE_SEARCH_SUGGESTION_CLASS}
            >
              <LootSearchHitContent hit={directSuggestion.hit} />
            </ComboboxItem>
          )}
          {status && (
            <div
              role="status"
              className={cn(
                "flex min-h-12 items-center border-b border-sidebar-border text-sm text-muted-foreground last:border-b-0",
                LIST_TILE_INSET_CLASS,
              )}
            >
              {status}
            </div>
          )}
          {groups.map((group) => (
            <ComboboxGroup key={group.label}>
              <ComboboxLabel
                className={cn(
                  LIST_GROUP_HEADING_CLASS,
                  LIST_TILE_INSET_CLASS,
                  "py-0",
                )}
              >
                {group.label}
              </ComboboxLabel>
              {group.suggestions.map((suggestion) => (
                <ComboboxItem
                  key={suggestion.value}
                  value={suggestion.value}
                  className={INLINE_SEARCH_SUGGESTION_CLASS}
                >
                  <LootSearchHitContent hit={suggestion.hit} />
                </ComboboxItem>
              ))}
            </ComboboxGroup>
          ))}
        </ComboboxList>
      </InlineSearchSuggestions>
    </Combobox>
  );
};
