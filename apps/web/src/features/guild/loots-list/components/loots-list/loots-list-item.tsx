import { DisplayItemRarity } from "@lootlog/domain/item-rarity";
import { LootSurface } from "@/components/common/legendary-loot/loot-surface";
import { hasLegendaryItem } from "@/components/common/legendary-loot/has-legendary-item";
import { LOOT_ROW_HOVER_CLASS } from "../../loots-list-layout";
import type { Loot } from "@/lib/loots/loot-types";
import { cn } from "cn";
import { useLootsFilters } from "@/hooks/use-loots-filters";
import { LIST_TILE_RULE_CLASS } from "@lootlog/ui/lib/list-tile";
import { LootPresentation } from "./loot-presentation";
import { LootHeaderActions } from "./loot-header-actions";
import { LootItemStackLootIdContext } from "./loot-item-stack-context";
import { LootItemDraw } from "@/features/guild/loots-list/components/loot-draw/loot-item-draw";
import { isLootDrawItem } from "@lootlog/domain/loot-draw";

type Props = {
  loot: Loot;
  position?: number;
  variant?: "tile" | "embedded";
  showWorld?: boolean;
};

export const LootsListItem = ({
  loot,
  position,
  variant = "tile",
  showWorld = false,
}: Props) => {
  const { filters, setFilters } = useLootsFilters();

  const legendary = hasLegendaryItem(loot.items);

  const legendsOnly =
    filters.rarities.length === 1 &&
    filters.rarities[0] === DisplayItemRarity.LEGENDARY;

  return (
    <LootSurface
      data-testid="loot-list-item"
      data-presentation={variant}
      legendaryId={legendary ? loot.id : undefined}
      decoration={variant === "tile" ? "items" : "compact"}
      legendPosition={legendsOnly ? position : undefined}
      className={cn(
        "group/loot relative isolate flex h-full flex-col",
        LOOT_ROW_HOVER_CLASS,
        variant === "tile" && LIST_TILE_RULE_CLASS,
        variant === "embedded" && !legendary && "even:bg-background/40",
      )}
    >
      <LootItemStackLootIdContext value={loot.id}>
        <LootPresentation
          loot={loot}
          typeFilter={
            variant === "tile"
              ? {
                  selected: filters.npcTypes,
                  toggle: (type) =>
                    setFilters({
                      npcTypes: filters.npcTypes.includes(type)
                        ? filters.npcTypes.filter((value) => value !== type)
                        : [...filters.npcTypes, type],
                    }),
                }
              : undefined
          }
          headerActions=<LootHeaderActions loot={loot} />
          decorateItem={(item, tile) =>
            isLootDrawItem(loot, item, []) ? (
              <LootItemDraw loot={loot} item={item}>
                {tile}
              </LootItemDraw>
            ) : (
              tile
            )
          }
          onShowPlayerLoots={(playerName) =>
            setFilters({ players: [playerName] })
          }
          selectedPlayerNames={filters.players}
          selectedItemNames={filters.itemNames}
          showWorld={showWorld}
        />
      </LootItemStackLootIdContext>
    </LootSurface>
  );
};
