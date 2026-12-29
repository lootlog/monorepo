import { CommandGroup, CommandItem } from "@lootlog/ui/components/command";
import * as m from "framer-motion/m";
import {
  isInScope,
  SEARCH_PANEL_MOTION,
  SEARCH_ROW_CLASS_NAME,
  type GuildSearchScope,
} from "./loot-search-presentation";
import { LootSearchHitContent } from "./loot-search-hit-content";
import {
  getLootSearchResultGroups,
  type LootSearchResultsState,
} from "./loot-search-suggestions";
import { SearchRowEnterHint } from "./search-row-enter-hint";

type Props = LootSearchResultsState & { scope: GuildSearchScope };

export const LootSearchResults = ({ scope, ...results }: Props) => (
  <m.div key="search-results" {...SEARCH_PANEL_MOTION}>
    {getLootSearchResultGroups(results)
      .filter(
        (group) =>
          group.suggestions.length > 0 && isInScope(scope, group.scope),
      )
      .map((group) => (
        <CommandGroup key={group.scope} heading={group.label}>
          {group.suggestions.map((suggestion) => (
            <CommandItem
              key={suggestion.value}
              value={suggestion.value}
              onSelect={suggestion.select}
              className={SEARCH_ROW_CLASS_NAME}
            >
              <LootSearchHitContent hit={suggestion.hit} />
              <SearchRowEnterHint />
            </CommandItem>
          ))}
        </CommandGroup>
      ))}
  </m.div>
);
