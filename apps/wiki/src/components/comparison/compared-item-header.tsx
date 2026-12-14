import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { Button } from "@lootlog/ui/components/button";
import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { LOOT_RARITY_TEXT_CLASS } from "@lootlog/ui/lib/item-rarity-colors";
import { cn } from "cn";
import { CatalogItemTile } from "@/components/catalog/catalog-item-tile";
import { ReforgeSelect } from "@/components/common/reforge-select";
import { UpgradeSelect } from "@/components/common/upgrade-select";
import { EquipButton } from "@/components/equipment/equip-button";
import { useItemComparison } from "@/contexts/item-comparison-context";
import { t } from "@/i18n/messages";
import { itemPageLink } from "@/lib/catalog-links";
import {
  isUpgradable,
  itemReforges,
  type ItemUpgrade,
  reforgeItem,
} from "@lootlog/domain/item-upgrade";
import { Hint } from "@/components/common/hint";

type ComparedItemHeaderProps = {
  item: CatalogItemDtoOutput;
  upgrade: ItemUpgrade;
};

export function ComparedItemHeader({ item, upgrade }: ComparedItemHeaderProps) {
  const { remove, setUpgrade } = useItemComparison();
  const rarity = resolveItemRarity(item.rarity);
  const reforges = itemReforges(item);
  const reforged = reforgeItem(item, upgrade.reforge);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <CatalogItemTile item={item} upgrade={upgrade} />
        <div className="flex gap-1">
          <EquipButton item={item} upgrade={upgrade} compact />
          <Hint label={t("comparison.remove", { name: item.name })}>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("comparison.remove", { name: item.name })}
              onClick={() => remove(item.id)}
            >
              <X aria-hidden="true" />
            </Button>
          </Hint>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        <Hint label={item.name}>
          <Link
            {...itemPageLink(item, upgrade)}
            className={cn(
              "line-clamp-2 text-sm font-semibold [overflow-wrap:anywhere] outline-none hover:underline focus-visible:underline",
              LOOT_RARITY_TEXT_CLASS[rarity],
            )}
          >
            {item.name}
          </Link>
        </Hint>
        <span className="text-xs font-normal text-muted-foreground tabular-nums">
          {t("common.levelShort", { level: reforged.lvl })}
        </span>
      </div>
      {reforges > 0 || isUpgradable(reforged) ? (
        <div className="grid gap-1.5">
          {reforges > 0 ? (
            <ReforgeSelect
              compact
              label={t("comparison.reforgeOf", { name: item.name })}
              itemLevel={item.lvl}
              reforges={reforges}
              value={Math.min(upgrade.reforge ?? 0, reforges)}
              onChange={(reforge) =>
                setUpgrade(item.id, {
                  ...upgrade,
                  reforge: reforge || undefined,
                })
              }
            />
          ) : null}
          {isUpgradable(reforged) ? (
            <UpgradeSelect
              compact
              label={t("comparison.upgradeOf", { name: item.name })}
              value={upgrade.level}
              onChange={(level) =>
                setUpgrade(
                  item.id,
                  level === upgrade.level
                    ? upgrade
                    : {
                        reforge: upgrade.reforge,
                        level,
                        symbol: upgrade.symbol,
                      },
                )
              }
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
