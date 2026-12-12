import { ArrowRight } from "lucide-react";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import type { ItemUpgrade } from "@lootlog/domain/item-upgrade";
import { ItemNameLink } from "@/components/catalog/item-name-link";
import { EquipmentSlotIcon } from "@/components/equipment/equipment-slot-icon";
import { t } from "@/i18n/messages";
import type { BuildSlotId } from "@/lib/build-finder/build-pool";
import { upgradeBonusName } from "@/lib/upgrade-bonus-text";

export type BuildItemSide = {
  item: CatalogItemDtoOutput | undefined;
  upgrade: ItemUpgrade | undefined;
};

type BuildItemChangeProps = {
  slotId: BuildSlotId;
  from: BuildItemSide;
  to: BuildItemSide;
};

const side = ({ item, upgrade }: BuildItemSide) =>
  item ? (
    <span className="flex min-w-0 items-center gap-1.5">
      <ItemNameLink item={item} upgrade={upgrade} highlight="" />
      {upgrade && upgrade.level > 0 ? (
        <span className="shrink-0 text-xs font-semibold text-signal-ready tabular-nums">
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
    </span>
  ) : (
    <span className="text-xs text-muted-foreground">
      {t("buildFinder.emptySlot")}
    </span>
  );

export function BuildItemChange({ slotId, from, to }: BuildItemChangeProps) {
  const label = t(`slots.${slotId}`);

  return (
    <li className="grid grid-cols-[1rem_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1 text-[0.8125rem] @xl:grid-cols-[1rem_minmax(0,1fr)_1rem_minmax(0,1fr)]">
      <span role="img" aria-label={label} title={label}>
        <EquipmentSlotIcon
          slot={slotId}
          className="size-4 text-muted-foreground"
        />
      </span>
      <span className="min-w-0 opacity-70">{side(from)}</span>
      <ArrowRight
        aria-label={t("buildFinder.replacedBy")}
        className="size-4 text-muted-foreground"
      />
      <span className="min-w-0">{side(to)}</span>
    </li>
  );
}
