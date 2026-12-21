import { cn } from "cn";
import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { ArrowRight, Ban, CornerDownRight, Lock } from "lucide-react";
import type { CatalogItemDto } from "@lootlog/client/catalog";
import {
  type ItemUpgrade,
  NO_UPGRADE,
  upgradeBonusOfferChance,
  upgradeItemStat,
} from "@lootlog/domain/item-upgrade";
import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { Button } from "@lootlog/ui/components/button";
import { ItemTile } from "@lootlog/ui/components/item-tile";
import { ItemNameLink } from "@/components/catalog/item-name-link";
import { EquipmentSlotIcon } from "@/components/equipment/equipment-slot-icon";
import { t } from "@/i18n/messages";
import type { BuildItemSide } from "@/lib/build-finder/build-item-side";
import type { BuildSlotId, ExcludedItem } from "@/lib/build-finder/build-pool";
import { ITEM_TILE_LABELS } from "@/lib/item-options";
import { formatOfferChance, upgradeBonusName } from "@/lib/upgrade-bonus-text";
import { Hint } from "@/components/common/hint";

type BuildItemChangeProps = {
  slotId: BuildSlotId;
  from: BuildItemSide | undefined;
  to: BuildItemSide;
  rerun?: BuildChangeRerun;
};

export type BuildChangeRerun = {
  isAvailable: boolean;
  onKeep: ((slotId: BuildSlotId) => void) | undefined;
  onExclude: (item: ExcludedItem) => void;
};

const tileItem = (item: CatalogItemDto, upgrade: ItemUpgrade) => ({
  icon: item.icon,
  name: item.name,
  rarity: resolveItemRarity(item.rarity),
  stat: upgradeItemStat(item, { ...upgrade, reforge: 0 }),
  type: item.type,
});

const bonusOfferChance = ({ item, upgrade }: BuildItemSide) =>
  item && upgrade?.bonus
    ? upgradeBonusOfferChance(item, upgrade.bonus)
    : undefined;

const side = (shown: BuildItemSide, compared?: BuildItemSide) => {
  const { item, upgrade } = shown;
  const offerChance = bonusOfferChance(shown);

  return item ? (
    <span className="flex min-w-0 items-center gap-2">
      <ItemTile
        item={tileItem(item, upgrade ?? NO_UPGRADE)}
        comparison={
          compared?.item
            ? {
                item: tileItem(compared.item, compared.upgrade ?? NO_UPGRADE),
                label: t("buildFinder.comparedWith"),
                lostLabel: t("buildFinder.lostStats"),
              }
            : undefined
        }
        labels={ITEM_TILE_LABELS}
      />
      <span className="flex min-w-0 flex-wrap items-center gap-x-1.5">
        <ItemNameLink item={item} upgrade={upgrade} highlight="" />
        {upgrade && upgrade.level > 0 ? (
          <span
            className={cn(
              "shrink-0 text-xs font-semibold tabular-nums",
              BATTLE_TEXT_COLORS.metric.positive,
            )}
          >
            {t("upgrade.level", { level: upgrade.level })}
          </span>
        ) : null}
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {t("common.levelShort", { level: item.lvl })}
        </span>
        {upgrade?.symbol ? (
          <span className="shrink-0 text-xs text-muted-foreground">
            {t(`legendaryBonus.${upgrade.symbol}`)}
          </span>
        ) : null}
        {upgrade?.bonus ? (
          <span className="shrink-0 text-xs text-muted-foreground">
            {upgradeBonusName(upgrade.bonus)}
          </span>
        ) : null}
        {offerChance === undefined ? null : (
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            ({formatOfferChance(offerChance)})
          </span>
        )}
      </span>
    </span>
  ) : (
    <span className="text-xs text-muted-foreground">
      {t("buildFinder.emptySlot")}
    </span>
  );
};

export function BuildItemChange({
  slotId,
  from,
  to,
  rerun,
}: BuildItemChangeProps) {
  const label = t(`slots.${slotId}`);
  const proposed = to.item;
  const isSwapped = from?.item?.id !== proposed?.id;

  return (
    <li
      className={cn(
        "grid grid-cols-[1rem_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1.5 border-b border-border/50 py-2 text-[0.8125rem] last:border-b-0",
        from && "@xl:grid-cols-[1rem_minmax(0,1fr)_1rem_minmax(0,1fr)]",
      )}
    >
      <Hint label={label}>
        <span role="img" aria-label={label}>
          <EquipmentSlotIcon
            slot={slotId}
            className="size-4 text-muted-foreground"
          />
        </span>
      </Hint>
      {from ? (
        <>
          <span className="min-w-0 opacity-70">{side(from)}</span>
          <span role="img" aria-label={t("buildFinder.replacedBy")}>
            <CornerDownRight className="size-4 text-muted-foreground @xl:hidden" />
            <ArrowRight className="hidden size-4 text-muted-foreground @xl:block" />
          </span>
        </>
      ) : null}
      <span className="min-w-0">{side(to, from)}</span>
      {rerun && isSwapped ? (
        <span className="col-span-full flex flex-wrap justify-end gap-1">
          {rerun.onKeep ? (
            <Hint label={t("buildFinder.slotLock.keepMineHint")}>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={!rerun.isAvailable}
                onClick={() => rerun.onKeep?.(slotId)}
              >
                <Lock aria-hidden="true" />
                {t("buildFinder.slotLock.keepMine")}
              </Button>
            </Hint>
          ) : null}
          {proposed ? (
            <Hint label={t("buildFinder.excludedItems.excludeHint")}>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={!rerun.isAvailable}
                onClick={() =>
                  rerun.onExclude({ id: proposed.id, name: proposed.name })
                }
              >
                <Ban aria-hidden="true" />
                {t("buildFinder.excludedItems.exclude")}
              </Button>
            </Hint>
          ) : null}
        </span>
      ) : null}
    </li>
  );
}
