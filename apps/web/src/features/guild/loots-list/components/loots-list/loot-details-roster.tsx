import type { WatchedItemScope } from "@/lib/user-notifications/watched-item-scope";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { LOOT_ROSTER_COLUMNS } from "./loot-roster-layout";
import { cn } from "cn";
import { Package, Users } from "lucide-react";
import { partition } from "es-toolkit";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { Item, Loot } from "@/lib/loots/loot-types";
import { LootDrawButton } from "@/features/guild/loots-list/components/loot-draw/loot-draw-button";
import { buildLootRoster } from "./build-loot-roster";
import { LootPlayersGrid } from "./loot-players-grid";
import { LootRecipientRow } from "./loot-recipient-row";

export const LootDetailsRoster = ({
  loot,
  canDraw,
  onShowPlayerLoots,
}: {
  loot: Loot;
  canDraw: boolean;
  onShowPlayerLoots?: (playerName: string) => void;
}) => {
  const { t } = useTranslation();
  const titleId = useId();
  const watchContext: WatchedItemScope = { world: loot.world };

  const {
    recipients,
    unassignedItems,
    bystanders,
    catchChances,
    isSnapshotUnavailable,
  } = buildLootRoster(loot);

  const showLootsFor = (playerName: string) =>
    onShowPlayerLoots ? () => onShowPlayerLoots(playerName) : undefined;

  const [assigned, withoutItems] = partition(
    recipients,
    (player) => player.items.length > 0,
  );

  const unassignedOnly = assigned.length === 0 && unassignedItems.length > 0;

  const renderItemAction = (item: Item) => (
    <LootDrawButton loot={loot} item={item} canVoid={canDraw} />
  );

  return (
    <section aria-labelledby={titleId} className="@container">
      <div>
        <h2
          id={titleId}
          className={cn(
            LOOT_ROSTER_COLUMNS,
            "sticky top-0 z-10 min-h-9 border-b border-sidebar-border bg-popover text-xs font-semibold text-foreground @max-[34rem]:flex @max-[34rem]:flex-wrap @max-[34rem]:justify-between",
          )}
        >
          {unassignedOnly ? (
            <span className="col-span-full flex items-center gap-1.5">
              <Package aria-hidden className="size-3.5" />
              {t("loots.details.unassignedCount", { count: loot.items.length })}
            </span>
          ) : (
            <>
              <span className="flex items-center gap-1.5">
                <Users aria-hidden className="size-3.5" />
                {t("loots.details.players", { count: recipients.length })}
              </span>
              <span className="flex items-center gap-1.5">
                <Package aria-hidden className="size-3.5" />
                {t("loots.details.items", { count: loot.items.length })}
              </span>
            </>
          )}
        </h2>
        <ul className="divide-y divide-sidebar-border">
          {assigned.map((player) => (
            <LootRecipientRow
              key={player.key}
              player={player}
              items={player.items}
              watchContext={watchContext}
              catchChances={catchChances}
              onShowLoots={showLootsFor(player.name)}
              renderItemAction={renderItemAction}
            />
          ))}
          {unassignedItems.length > 0 && (
            <LootRecipientRow
              showUnassignedLabel={!unassignedOnly}
              items={unassignedItems}
              watchContext={watchContext}
              renderItemAction={renderItemAction}
            />
          )}
        </ul>
      </div>
      <LootPlayersGrid
        title={t(
          unassignedOnly
            ? "loots.details.participants"
            : "loots.details.playersWithoutItems",
          {
            count: withoutItems.length,
          },
        )}
        players={withoutItems}
        watchContext={watchContext}
        showLootsFor={showLootsFor}
      />
      <LootPlayersGrid
        title={t("loots.details.bystanders", { count: bystanders.length })}
        players={bystanders}
        watchContext={watchContext}
        showLootsFor={showLootsFor}
        muted
      />
      {isSnapshotUnavailable && (
        <p
          className={cn(
            "border-t border-sidebar-border py-2.5 text-xs text-muted-foreground",
            LIST_TILE_INSET_CLASS,
          )}
        >
          {t("loots.details.mapPlayersUnavailable")}
        </p>
      )}
    </section>
  );
};
