import { useState } from "react";
import { groupBy, sumBy } from "es-toolkit";
import { isUpgradable, UPGRADE_LEVELS } from "@lootlog/domain/item-upgrade";
import { itemUpgradeCost } from "@lootlog/domain/item-upgrade-cost";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import {
  ITEM_RARITIES_BY_VALUE,
  resolveItemRarity,
} from "@lootlog/domain/item-rarity";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import { useWornItems } from "@/hooks/use-worn-items";
import { t } from "@/i18n/messages";
import {
  formatGold,
  formatUpgradePoints,
  upgradeCurrencyName,
} from "@/lib/upgrade-cost-format";
import { formatNumber } from "@lootlog/domain/locale";
import { EmptyNotice } from "@/components/common/empty-notice";
import { SetItemRow } from "./set-item-row";

const TARGETS = ["set", "max"] as const;

type Target = (typeof TARGETS)[number];

const MAX_LEVEL = UPGRADE_LEVELS.at(-1) ?? 5;

export function SetUpgradeCost() {
  const wornItems = useWornItems();
  const [target, setTarget] = useState<Target>("set");

  const rows = [...wornItems].map(([slotId, { item, upgrade }]) => {
    const level = target === "max" ? MAX_LEVEL : upgrade.level;

    return {
      slotId,
      item,
      upgrade,
      level,
      canUpgrade: isUpgradable(item),
      cost: itemUpgradeCost(item, level),
    };
  });

  const byRarity = groupBy(rows, ({ item }) => resolveItemRarity(item.rarity));

  const currencyTiles = ITEM_RARITIES_BY_VALUE.flatMap((rarity) => {
    const essence = sumBy(byRarity[rarity] ?? [], ({ cost }) => cost.essence);

    return essence > 0
      ? [{ label: upgradeCurrencyName(rarity), value: formatNumber(essence) }]
      : [];
  });

  const points = sumBy(rows, ({ cost }) => cost.points);
  const gold = sumBy(rows, ({ cost }) => cost.gold);

  return (
    <SectionCard variant="band" aria-labelledby="set-page-upgrade-cost">
      <SectionCardHeader
        variant="band"
        id="set-page-upgrade-cost"
        title={t("setPage.upgradeCostTitle")}
        description={t("setPage.upgradeCostDescription")}
      />
      <SectionCardContent variant="band" className="flex flex-col gap-4">
        <ToggleGroup
          aria-label={t("setPage.upgradeCostTarget")}
          variant="outline"
          size="sm"
          spacing={1.5}
          value={[target]}
          onValueChange={([pressed]) => {
            const next = TARGETS.find((value) => value === pressed);

            if (next) setTarget(next);
          }}
        >
          <ToggleGroupItem value="set">
            {t("setPage.upgradeCostToSet")}
          </ToggleGroupItem>
          <ToggleGroupItem value="max">
            {t("setPage.upgradeCostToMax")}
          </ToggleGroupItem>
        </ToggleGroup>

        {rows.length === 0 ? (
          <EmptyNotice>{t("setPage.noItems")}</EmptyNotice>
        ) : points === 0 ? (
          <EmptyNotice>{t("setPage.upgradeCostNone")}</EmptyNotice>
        ) : (
          <>
            <StatsTileGrid
              framed
              aria-live="polite"
              className="sm:grid-cols-2 xl:grid-cols-4"
            >
              <StatsTile
                label={t("upgrade.cost.points")}
                value={formatNumber(points)}
              />
              <StatsTile
                label={t("upgrade.cost.gold")}
                value={formatGold(gold)}
              />
              {currencyTiles.map((tile) => (
                <StatsTile
                  key={tile.label}
                  label={tile.label}
                  value={tile.value}
                />
              ))}
            </StatsTileGrid>
            <section
              aria-labelledby="set-upgrade-cost-items"
              className="flex flex-col gap-1"
            >
              <h3
                id="set-upgrade-cost-items"
                className="text-base font-semibold text-foreground"
              >
                {t("setPage.upgradeCostItems")}
              </h3>
              <ul className="divide-y divide-border/60">
                {rows.map(
                  ({ slotId, item, upgrade, level, canUpgrade, cost }) => (
                    <SetItemRow
                      key={slotId}
                      item={item}
                      upgrade={upgrade}
                      detail={
                        canUpgrade && level > 0
                          ? `${t(`slots.${slotId}`)} · ${t("setPage.upgradeCostTo", { level })}`
                          : t(`slots.${slotId}`)
                      }
                    >
                      {canUpgrade ? (
                        <div className="flex flex-col items-end gap-0.5 tabular-nums">
                          <span className="font-semibold text-foreground">
                            {formatUpgradePoints(cost.points)}
                          </span>
                          {level === MAX_LEVEL ? (
                            <span className="text-xs text-muted-foreground">
                              {t("setPage.upgradeCostExtras", {
                                essence: formatNumber(cost.essence),
                                currency: upgradeCurrencyName(item.rarity),
                                gold: formatGold(cost.gold),
                              })}
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">
                          {t("setPage.upgradeCostNotUpgradable")}
                        </span>
                      )}
                    </SetItemRow>
                  ),
                )}
              </ul>
            </section>
          </>
        )}
      </SectionCardContent>
    </SectionCard>
  );
}
