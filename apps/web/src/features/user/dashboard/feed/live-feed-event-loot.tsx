/* oxlint-disable react-doctor/no-array-index-as-key -- Items belong to immutable loot events and never reorder within their row. Identical drops may share catalog IDs and HIDs, so the occurrence index disambiguates them. */
import {
  DisplayItemRarity,
  resolveItemRarity,
} from "@lootlog/domain/item-rarity";
import { useTranslation } from "react-i18next";
import { ItemTile } from "@/components/tiles/item-tile";
import type { FeedLoot } from "./live-feed-state";

const VISIBLE_ITEMS = 4;

export function LiveFeedEventLoot({ loots }: { loots: FeedLoot[] }) {
  const { t } = useTranslation();

  const items = loots.flatMap((loot) =>
    (loot.summary?.items ?? loot.items).map((item) => ({
      ...item,
      stat: item.stat ?? "",
      type: item.type ?? null,
      rarity: resolveItemRarity(item.rarity),
    })),
  );

  const visible =
    items.length > VISIBLE_ITEMS
      ? [...items]
          .sort(
            (a, b) =>
              Number(b.rarity === DisplayItemRarity.LEGENDARY) -
              Number(a.rarity === DisplayItemRarity.LEGENDARY),
          )
          .slice(0, VISIBLE_ITEMS)
      : items;

  const hidden =
    Math.max(0, items.length - VISIBLE_ITEMS) +
    loots.reduce(
      (sum, loot) => sum + (loot.summary ? 0 : loot.additionalItemsCount),
      0,
    );

  return (
    <ul
      className="flex min-w-0 flex-wrap items-center gap-1"
      aria-label={t("statistics.feedItems")}
    >
      {visible.map((item, index) => (
        <li key={`${item.id}:${index}`} className="flex">
          <ItemTile item={item} />
        </li>
      ))}
      {hidden > 0 && (
        <li className="px-1 text-xs font-medium tabular-nums text-muted-foreground">
          <span aria-hidden>+{hidden}</span>
          <span className="sr-only">
            {t("statistics.feedMoreItems", { count: hidden })}
          </span>
        </li>
      )}
    </ul>
  );
}
