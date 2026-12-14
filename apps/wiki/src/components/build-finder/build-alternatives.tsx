import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { formatShare } from "@/components/fight/fight-stat-rows";
import { t } from "@/i18n/messages";
import { buildItemSide } from "@/lib/build-finder/build-item-side";
import { changedSlots } from "@/lib/build-finder/build-pool";
import type { BuildAlternative } from "@/lib/build-finder/build-search";
import { BuildItemChange } from "./build-item-change";
import { BuildItemChangeList } from "./build-item-change-list";
import { formatWinRateDelta } from "./build-win-rate-delta";

type BuildAlternativesProps = {
  base: EquipmentSet;
  baseWinRate: number;
  alternatives: readonly BuildAlternative[];
  itemsById: ReadonlyMap<number, CatalogItemDtoOutput>;
};

export function BuildAlternatives({
  base,
  baseWinRate,
  alternatives,
  itemsById,
}: BuildAlternativesProps) {
  return (
    <div className="flex flex-col gap-2">
      {alternatives.map(({ availability, set, winRate }) => (
        <div
          key={availability}
          className="flex flex-col gap-2 rounded-md border border-border p-3"
        >
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="text-sm font-medium">
              {t(`buildFinder.alternatives.${availability}`)}
            </span>
            <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
              {t("buildFinder.alternatives.winRate", {
                winRate: formatShare(winRate),
              })}
              <span className="rounded-full bg-muted px-1.5 font-semibold text-foreground">
                {t("buildFinder.alternatives.versusProposed", {
                  delta: formatWinRateDelta(winRate - baseWinRate),
                })}
              </span>
            </span>
          </p>
          <BuildItemChangeList
            fromLabel={t("buildFinder.changeColumns.proposed")}
            toLabel={t("buildFinder.changeColumns.replacement")}
          >
            {changedSlots(base, set).map((slotId) => (
              <BuildItemChange
                key={slotId}
                slotId={slotId}
                from={buildItemSide(base, slotId, itemsById)}
                to={buildItemSide(set, slotId, itemsById)}
              />
            ))}
          </BuildItemChangeList>
        </div>
      ))}
    </div>
  );
}
