import { DisplayItemRarity } from "@lootlog/domain/item-rarity";
import { useTranslation } from "react-i18next";

export function useItemTileLabels(type?: string | null) {
  const { t } = useTranslation();

  const typeLabels = type ? { [type]: t(`itemType.${type}`) } : {};

  return {
    obtainedBy: t("loots.list.obtainedBy"),
    rarity: {
      [DisplayItemRarity.COMMON]: t("itemRarity.COMMON"),
      [DisplayItemRarity.HEROIC]: t("itemRarity.HEROIC"),
      [DisplayItemRarity.LEGENDARY]: t("itemRarity.LEGENDARY"),
      [DisplayItemRarity.UNIQUE]: t("itemRarity.UNIQUE"),
      [DisplayItemRarity.UPGRADED]: t("itemRarity.UPGRADED"),
    },
    type: typeLabels,
    upgradeLevel: t("loots.list.upgradeLevel"),
  };
}
