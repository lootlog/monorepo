import { itemStatValue } from "@lootlog/domain/item-stat";
import { CREATED_ITEM_TYPES } from "@lootlog/domain/item-creation";
import type { CatalogItemDto } from "@lootlog/client/catalog";
import {
  DisplayItemRarity,
  resolveItemRarity,
} from "@lootlog/domain/item-rarity";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { t } from "@/i18n/messages";

export const RARITY_OPTIONS = [
  DisplayItemRarity.UNIQUE,
  DisplayItemRarity.HEROIC,
  DisplayItemRarity.UPGRADED,
  DisplayItemRarity.LEGENDARY,
] as const;

export const findRequiredProfessions = (stat: string) => {
  const required = itemStatValue(stat, "reqp") ?? "";

  return PROFESSION_SHORTNAMES.filter((profession) =>
    required.includes(profession),
  );
};

export const ITEM_TYPE_OPTIONS = [
  ...CREATED_ITEM_TYPES,
  "NEUTRAL",
  "CONSUME",
  "OUTFITS",
  "PETS",
  "TELEPORTS",
  "GOLD",
  "KEYS",
  "QUEST",
  "RENEWABLE",
  "BOOK",
  "BAG",
  "BLESS",
  "UPGRADE",
  "RECIPE",
  "COINAGE",
] as const;

export const itemTileItem = (
  item: Pick<CatalogItemDto, "icon" | "name" | "rarity" | "stat" | "type">,
  stat = item.stat,
) => ({
  icon: item.icon,
  name: item.name,
  rarity: resolveItemRarity(item.rarity),
  stat,
  type: item.type,
});

export const ITEM_TILE_LABELS = {
  rarity: Object.fromEntries(
    [DisplayItemRarity.COMMON, ...RARITY_OPTIONS].map((rarity) => [
      rarity,
      t(`itemRarity.${rarity}`),
    ]),
  ),
  type: Object.fromEntries(
    ITEM_TYPE_OPTIONS.map((type) => [type, t(`itemType.${type}`)]),
  ),
  upgradeLevel: t("upgrade.label"),
};
