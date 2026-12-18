import type { ReactNode } from "react";
import type { DecorateLootItem } from "./item-stack";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import {
  buildLootData,
  type LootPresentationData,
} from "./build-loot-presentation";
import { LootNpcs } from "./loot-npcs";
import { LootContent } from "./loot-content";
import { LootFooter } from "./loot-footer";

const EMPTY_NAMES: string[] = [];

export const LootPresentation = ({
  loot,
  headerActions,
  onShowPlayerLoots,
  selectedPlayerNames = EMPTY_NAMES,
  selectedItemNames = EMPTY_NAMES,
  decorateItem,
  showWorld = false,
}: {
  loot: LootPresentationData;
  headerActions: ReactNode;
  onShowPlayerLoots?: (name: string) => void;
  selectedPlayerNames?: string[];
  selectedItemNames?: string[];
  decorateItem?: DecorateLootItem;
  showWorld?: boolean;
}) => {
  const { itemsByPlayer, unassignedItems, sortedPlayers, catchChances } =
    buildLootData(loot);

  return (
    <>
      <div
        className={cn(
          "flex min-h-11 items-center justify-between gap-3 py-1.5",
          LIST_TILE_INSET_CLASS,
        )}
      >
        <div className="min-w-0 flex-1">
          <LootNpcs npcs={loot.npcs} />
        </div>
        {headerActions}
      </div>
      <LootContent
        sortedPlayers={sortedPlayers}
        itemsByPlayer={itemsByPlayer}
        unassignedItems={unassignedItems}
        catchChances={catchChances}
        watchContext={{ world: loot.world }}
        onShowPlayerLoots={onShowPlayerLoots}
        selectedPlayerNames={selectedPlayerNames}
        selectedItemNames={selectedItemNames}
        decorateItem={decorateItem}
      />
      <LootFooter
        world={showWorld ? loot.world : undefined}
        location={loot.location}
        date={timestampToDate(loot.createdAt)}
        playersCount={loot.players.length}
        itemsCount={loot.items.length}
      />
    </>
  );
};
