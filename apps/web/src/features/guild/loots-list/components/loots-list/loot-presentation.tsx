import type { ReactNode } from "react";
import type { DecorateLootItem } from "./item-stack";
import { timestampToDate } from "@/utils/date/parse-timestamp-to-date";
import { LootEntryLayout } from "./loot-entry-layout";
import { LootPlayerWithItems } from "./loot-player-with-items";
import { LootUnassignedItems } from "./loot-unassigned-items";
import {
  buildLootData,
  type LootPresentationData,
} from "./build-loot-presentation";
import { LootNpcs, type LootNpcsProps } from "./loot-npcs";

import { LootFooter } from "./loot-footer";

const EMPTY_NAMES: string[] = [];

export const LootPresentation = ({
  loot,
  headerActions,
  typeFilter,
  onShowPlayerLoots,
  selectedPlayerNames = EMPTY_NAMES,
  selectedItemNames = EMPTY_NAMES,
  decorateItem,
  showWorld = false,
}: {
  loot: LootPresentationData;
  headerActions: ReactNode;
  typeFilter?: LootNpcsProps["typeFilter"];
  onShowPlayerLoots?: (name: string) => void;
  selectedPlayerNames?: string[];
  selectedItemNames?: string[];
  decorateItem?: DecorateLootItem;
  showWorld?: boolean;
}) => {
  const { itemsByPlayer, unassignedItems, sortedPlayers, catchChances } =
    buildLootData(loot);

  const selectedNames = new Set(selectedPlayerNames);
  const watchContext = { world: loot.world };

  return (
    <LootEntryLayout
      title={<LootNpcs npcs={loot.npcs} typeFilter={typeFilter} />}
      actions={headerActions}
      players={sortedPlayers.map((player) => (
        <LootPlayerWithItems
          key={player.id}
          player={player}
          items={itemsByPlayer[player.id] || []}
          catchChances={catchChances}
          watchContext={watchContext}
          onShowLoots={
            onShowPlayerLoots ? () => onShowPlayerLoots(player.name) : undefined
          }
          hasPlayerFilter={selectedPlayerNames.length > 0}
          isPlayerSelected={selectedNames.has(player.name)}
          selectedItemNames={selectedItemNames}
          decorateItem={decorateItem}
        />
      ))}
      unassigned={
        <LootUnassignedItems
          items={unassignedItems}
          watchContext={watchContext}
          selectedItemNames={selectedItemNames}
          decorateItem={decorateItem}
        />
      }
      footer={
        <LootFooter
          world={showWorld ? loot.world : undefined}
          location={loot.location}
          date={timestampToDate(loot.createdAt)}
          playersCount={loot.players.length}
          itemsCount={loot.items.length}
        />
      }
    />
  );
};
