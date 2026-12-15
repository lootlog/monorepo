import { useId } from "react";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import {
  isUpgradable,
  itemReforges,
  type ItemUpgrade,
  reforgeItem,
  upgradeBonusOptions,
} from "@lootlog/domain/item-upgrade";
import { ReforgeSelect } from "@/components/common/reforge-select";
import { UpgradeBonusSelect } from "@/components/common/upgrade-bonus-select";
import { UpgradeSelect } from "@/components/common/upgrade-select";
import { t } from "@/i18n/messages";

type ItemUpgradePreviewProps = {
  item: CatalogItemDtoOutput;
  upgrade: ItemUpgrade;
  onChange: (upgrade: ItemUpgrade) => void;
};

export function ItemUpgradePreview({
  item,
  upgrade,
  onChange,
}: ItemUpgradePreviewProps) {
  const id = useId();
  const reforges = itemReforges(item);
  const reforged = reforgeItem(item, upgrade.reforge);
  const bonuses = upgradeBonusOptions(reforged);

  if (reforges === 0 && !isUpgradable(reforged)) return null;

  return (
    <SectionCard variant="band" aria-labelledby={`${id}-title`}>
      <SectionCardHeader
        variant="band"
        id={`${id}-title`}
        title={t("itemCreator.upgradePreview")}
      />
      <SectionCardContent variant="band" className="flex flex-col gap-2">
        <div className="flex gap-2 *:flex-1">
          {reforges > 0 ? (
            <ReforgeSelect
              compact
              itemLevel={item.lvl}
              reforges={reforges}
              value={Math.min(upgrade.reforge ?? 0, reforges)}
              onChange={(reforge) =>
                onChange({ ...upgrade, reforge: reforge || undefined })
              }
            />
          ) : null}
          {isUpgradable(reforged) ? (
            <UpgradeSelect
              compact
              value={upgrade.level}
              onChange={(level) =>
                onChange({
                  ...upgrade,
                  level,
                  bonus: level === 5 ? upgrade.bonus : undefined,
                })
              }
            />
          ) : null}
        </div>
        {isUpgradable(reforged) && bonuses.length > 0 ? (
          <UpgradeBonusSelect
            compact
            options={bonuses}
            value={upgrade.bonus}
            onChange={(bonus) =>
              onChange(
                bonus
                  ? { ...upgrade, level: 5, bonus }
                  : { ...upgrade, bonus: undefined },
              )
            }
          />
        ) : null}
        <p className="text-xs text-muted-foreground">
          {t("itemCreator.upgradePreviewHint")}
        </p>
      </SectionCardContent>
    </SectionCard>
  );
}
