import { cn } from "cn";
import type {
  CatalogDropSourceDtoOutput,
  CatalogItemDtoOutput,
} from "@lootlog/client/catalog";
import { CompareButton } from "@/components/comparison/compare-button";
import { EquipButton } from "@/components/equipment/equip-button";
import { useItemForCharacter } from "@/hooks/use-item-for-character";
import { t } from "@/i18n/messages";
import {
  isCrafted,
  NO_UPGRADE,
  upgradeItemStat,
} from "@lootlog/domain/item-upgrade";
import { attackSpeedUpgrade } from "@lootlog/domain/item-upgrade-attack-speed";
import { CatalogItemTile } from "./catalog-item-tile";
import { type AttackSpeedRanking, ItemAttackSpeed } from "./item-attack-speed";
import { ItemDamageTypes } from "./item-damage-types";
import { ItemDropRate } from "./item-drop-rate";
import { ItemEvent } from "./item-event";
import { ItemGrip } from "./item-grip";
import { ItemLegendaryBonus } from "./item-legendary-bonus";
import { ItemNameLink } from "./item-name-link";
import { ItemProfessions } from "./item-professions";
import { ItemRetired } from "./item-retired";
import { ItemSource } from "./item-source";
import { monsterIdentity } from "@/lib/group-items-by-monster";
import { ITEM_ROW_CLASS } from "@/lib/item-list-layout";
import { LIST_TILE_HOVER_CLASS } from "@lootlog/ui/lib/list-tile";

type CatalogItemCardProps = {
  item: CatalogItemDtoOutput;
  showSource?: boolean;
  highlight?: string;
  maxLevel?: number;
  attackSpeed?: AttackSpeedRanking;
  dropRateOf?: Pick<CatalogDropSourceDtoOutput, "name" | "type">;
};

export function CatalogItemCard({
  item,
  showSource = true,
  highlight = "",
  maxLevel,
  attackSpeed,
  dropRateOf,
}: CatalogItemCardProps) {
  const looted = useItemForCharacter(item, maxLevel);

  const upgrade =
    attackSpeed === "upgraded" ? attackSpeedUpgrade(looted) : NO_UPGRADE;

  const shown = { ...looted, stat: upgradeItemStat(looted, upgrade) };

  return (
    <article
      data-list-tile
      className={cn(ITEM_ROW_CLASS, LIST_TILE_HOVER_CLASS)}
    >
      <CatalogItemTile item={looted} upgrade={upgrade} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <ItemNameLink item={item} upgrade={upgrade} highlight={highlight} />
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <span className="shrink-0 tabular-nums">
            {t("common.levelShort", { level: shown.lvl })}
          </span>
          {attackSpeed ? (
            <ItemAttackSpeed stat={shown.stat} bonus={upgrade.bonus} />
          ) : null}
          <ItemProfessions stat={shown.stat} />
          <ItemGrip type={item.type} />
          <ItemDamageTypes stat={shown.stat} />
          <ItemEvent stat={shown.stat} isEvent={item.event} />
          <ItemRetired isRetired={item.retired} />
          <ItemLegendaryBonus stat={shown.stat} />
          {showSource ? <ItemSource item={item} /> : null}
          {dropRateOf ? (
            <ItemDropRate
              npcType={dropRateOf.type}
              rate={
                item.droppedBy.find(
                  (source) =>
                    monsterIdentity(source) === monsterIdentity(dropRateOf),
                )?.dropRate ?? null
              }
            />
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 gap-1">
        <EquipButton
          item={item}
          upgrade={isCrafted(upgrade) ? upgrade : undefined}
          compact
        />
        <CompareButton item={item} upgrade={upgrade} compact />
      </div>
    </article>
  );
}
