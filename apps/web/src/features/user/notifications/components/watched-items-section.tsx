import { CreateButton } from "@/components/common/create-button";

import { ListGroupHeading } from "@lootlog/ui/components/list-group-heading";
import { LIST_BAND_HEADING_CLASS } from "@lootlog/ui/lib/list-tile";
import { ResultsSurface } from "@/components/common/results-surface";
import { useFilteredListSurface } from "@/components/common/use-filtered-list-surface";
import { SettingsListEmpty } from "@/components/common/settings-list-empty";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { upperFirst } from "es-toolkit";
import { ListTileEmpty } from "@/components/common/list-tile-empty";
import { Package, Globe, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { WatchedItemTile } from "@/features/user/notifications/components/watched-item-tile";
import { useWatchedItemRemoval } from "@/features/user/notifications/components/use-watched-item-removal";
import type { WatchedItemResponseDto } from "@lootlog/client/main";

const getWatchedItemGuildIds = (filters: { guildIds?: string[] } | null) =>
  filters?.guildIds ?? [];

type WatchedItemsSectionProps = {
  watchedItems: WatchedItemResponseDto[];
  watchedItemsLimit: number;
  guilds: Array<{ id: string; name: string }>;
  canAddWatch: boolean;
  onAddWatch: () => void;
  trailing?: ReactNode;
};

export const WatchedItemsSection = ({
  watchedItems: allWatchedItems,
  watchedItemsLimit,
  guilds,
  canAddWatch,
  onAddWatch,
  trailing,
}: WatchedItemsSectionProps) => {
  const { t } = useTranslation();
  const { removingIds, remove } = useWatchedItemRemoval();

  const watchedItems = allWatchedItems.filter(
    (watchedItem) => !removingIds.has(watchedItem.id),
  );

  const guildNames = new Map(guilds.map(({ id, name }) => [id, name]));

  const rows = watchedItems.map((watchedItem) => {
    const ids = getWatchedItemGuildIds(
      watchedItem.notificationRule?.filters ?? null,
    );

    const guildLabels: string[] = [];
    const missingGuildIds: string[] = [];

    for (const id of ids) {
      const name = guildNames.get(id);

      if (name) guildLabels.push(name);
      else missingGuildIds.push(id);
    }

    return { watchedItem, guildLabels, missingGuildIds };
  });

  const { visible, clear, surface } = useFilteredListSurface({
    items: rows,
    searchLabel: t("settings.userNotifications.watchList.search"),
    searchText: ({ watchedItem: item, guildLabels }) =>
      [
        item.itemSnapshot?.name,
        item.itemName,
        item.itemId,
        item.world,
        ...guildLabels,
      ].join(" "),
    group: ({ watchedItem }) => watchedItem.world,
    filterLabel: t("settings.userNotifications.fields.world"),
    filterIcon: Globe,
    describe: upperFirst,
  });

  const watchedItemsCount = watchedItems.length;
  const canAdd = canAddWatch && watchedItemsCount < watchedItemsLimit;
  const addLabel = t("settings.userNotifications.actions.addWatch");

  return (
    <>
      <ListGroupHeading
        className={LIST_BAND_HEADING_CLASS}
        id="user-notifications-watched-items"

        count={t("settings.userNotifications.watchLimitStatus", {
          count: watchedItemsCount,
          limit: watchedItemsLimit,
        })}

        trailing={
          <div className="flex items-center gap-1">
            <CreateButton toolbar disabled={!canAdd} onClick={onAddWatch}>
              {addLabel}
            </CreateButton>
            {trailing}
          </div>
        }
      >
        {t("settings.userNotifications.watchList.title")}
      </ListGroupHeading>
      <ResultsSurface
        {...(watchedItemsCount ? surface : {})}
        filtersLabel={t("settings.userNotifications.watchList.title")}
      >
        {visible.length ? (
          <ul>
            {visible.map((row) => (
              <WatchedItemTile
                key={row.watchedItem.id}
                {...row}
                onRemove={remove}
              />
            ))}
          </ul>
        ) : watchedItemsCount ? (
          <SettingsListEmpty
            icon={SearchX}
            title={t("settings.userNotifications.watchList.noResults")}
            description={t(
              "settings.userNotifications.watchList.noResultsHint",
            )}
            action={<ClearFiltersButton onClear={clear} />}
          />
        ) : (
          <ListTileEmpty icon={Package} className="watched-items-empty">
            {t("settings.userNotifications.empty.watchedItems")}{" "}
            {t("settings.userNotifications.description")}
            {!canAddWatch &&
              ` ${t("settings.userNotifications.dm.requiredHint")}`}
          </ListTileEmpty>
        )}
      </ResultsSurface>
    </>
  );
};
