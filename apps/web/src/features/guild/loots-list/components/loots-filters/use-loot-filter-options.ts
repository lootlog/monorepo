import {
  BowArrow,
  Crown,
  Footprints,
  Gem,
  ShieldPlus,
  Star,
  Sword,
  Swords,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";
import { getProfessionColor } from "@/lib/utils/professions";
import { LootItemResponseDtoProfItem, NpcType } from "@lootlog/client/main";
import { DisplayItemRarity } from "@lootlog/domain/item-rarity";
import { useTranslation } from "react-i18next";

import { getShortnameByProf } from "@lootlog/domain/profession";

type LootQuickFilter = {
  icon: LucideIcon;
  id: string;
  label: string;
  category: string;
  filters: {
    rarities?: string[];
    npcTypes?: string[];
  };
  isDefault: true;
};

const PROFESSIONS = [
  [LootItemResponseDtoProfItem.WARRIOR, Sword],
  [LootItemResponseDtoProfItem.PALADIN, ShieldPlus],
  [LootItemResponseDtoProfItem.HUNTER, BowArrow],
  [LootItemResponseDtoProfItem.MAGE, WandSparkles],
  [LootItemResponseDtoProfItem.BLADE_DANCER, Swords],
  [LootItemResponseDtoProfItem.TRACKER, Footprints],
] as const;

export function useLootFilterOptions() {
  const { t } = useTranslation();

  const rarityOptions = [
    { value: DisplayItemRarity.LEGENDARY, label: t("itemRarity.LEGENDARY") },
    { value: DisplayItemRarity.HEROIC, label: t("itemRarity.HEROIC") },
    { value: DisplayItemRarity.UNIQUE, label: t("itemRarity.UNIQUE") },
  ];

  const npcTypeOptions = [
    { value: NpcType.TITAN, label: t("npcType.TITAN") },
    { value: NpcType.COLOSSUS, label: t("npcType.COLOSSUS") },
    { value: NpcType.HERO, label: t("npcType.HERO") },
    { value: NpcType.EVENT_HERO, label: t("npcType.EVENT_HERO") },
    { value: NpcType.ELITE3, label: t("npcType.ELITE3") },
    { value: NpcType.ELITE2, label: t("npcType.ELITE2") },
    { value: NpcType.ELITE, label: t("npcType.ELITE") },
    { value: NpcType.NPC, label: t("npcType.NPC") },
  ];

  const professionOptions = PROFESSIONS.map(([value, icon]) => {
    const shortname = getShortnameByProf(value);

    return {
      value,
      icon,
      iconColor: shortname && getProfessionColor(shortname),
      label: t(`professions.${shortname}`),
    };
  });

  const defaultQuickFilters: LootQuickFilter[] = [
    {
      id: "default-legendary",
      icon: Gem,
      label: t("loots.filtersPanel.quickFilters.legendaryLabel"),
      category: t("loots.filtersPanel.quickFilters.itemCategory"),
      filters: {
        rarities: [DisplayItemRarity.LEGENDARY],
      },
      isDefault: true,
    },
    {
      id: "default-titan",
      icon: Crown,
      label: t("loots.filtersPanel.quickFilters.titanLabel"),
      category: t("loots.filtersPanel.quickFilters.npcCategory"),
      filters: {
        npcTypes: [NpcType.TITAN],
      },
      isDefault: true,
    },
    {
      id: "default-heros",
      icon: Star,
      label: t("loots.filtersPanel.quickFilters.heroLabel"),
      category: t("loots.filtersPanel.quickFilters.npcCategory"),
      filters: {
        npcTypes: [NpcType.HERO, NpcType.EVENT_HERO],
      },
      isDefault: true,
    },
  ];

  return {
    defaultQuickFilters,
    npcTypeOptions,
    professionOptions,
    rarityOptions,
  };
}
