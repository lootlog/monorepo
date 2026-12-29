import { LOOT_ROW_HOVER_CLASS } from "../../loots-list-layout";
import { PackageOpen } from "lucide-react";
import { LootRosterPlayerInfo } from "./loot-roster-player-info";
import type { WatchedItemScope } from "@/lib/user-notifications/watched-item-scope";
import { LOOT_ROSTER_COLUMNS } from "./loot-roster-layout";
import { cn } from "cn";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Item } from "@/lib/loots/loot-types";
import type { LootRosterPlayer } from "./build-loot-roster";
import type { CatchChances } from "./build-loot-presentation";
import { groupIdenticalItems } from "./group-identical-items";
import { LootItemLine } from "./loot-item-line";

export const LootRecipientRow = ({
  player,
  showUnassignedLabel,
  watchContext,
  catchChances,
  onShowLoots,
  items,
  renderItemAction,
}: {
  player?: LootRosterPlayer;
  showUnassignedLabel?: boolean;
  watchContext: WatchedItemScope;
  catchChances?: CatchChances;
  onShowLoots?: () => void;
  items: Item[];
  renderItemAction: (item: Item) => ReactNode;
}) => {
  const { t } = useTranslation();

  return (
    <li
      className={cn(
        LOOT_ROSTER_COLUMNS,
        "py-2",
        LOOT_ROW_HOVER_CLASS,
        !player && "grid-cols-1 @[34rem]:grid-cols-1",
      )}
    >
      {player ? (
        <LootRosterPlayerInfo
          player={player}
          world={watchContext.world}
          onShowLoots={onShowLoots}
        />
      ) : showUnassignedLabel ? (
        <div className="flex items-center gap-2 text-sm font-medium">
          <PackageOpen aria-hidden className="size-4 shrink-0" />
          {t("loots.list.unassignedItems")}
        </div>
      ) : null}
      <div
        className={cn(
          "grid min-w-0 grid-cols-1 gap-x-6 gap-y-2.5",
          !player && "@[40rem]:grid-cols-2",
        )}
      >
        {groupIdenticalItems(items).map((entry) => (
          <LootItemLine
            key={entry.item.hid}
            entry={entry}
            watchContext={watchContext}
            catchChance={catchChances?.get(entry.item.hid)}
            action={renderItemAction(entry.item)}
          />
        ))}
      </div>
    </li>
  );
};
