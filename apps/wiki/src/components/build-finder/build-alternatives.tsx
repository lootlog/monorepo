import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { formatShare } from "@/components/fight/fight-stat-rows";
import { t } from "@/i18n/messages";
import { buildItemSide } from "@/lib/build-finder/build-item-side";
import { changedSlots } from "@/lib/build-finder/build-pool";
import type { BuildAlternative } from "@/lib/build-finder/build-search";
import { BuildItemChange } from "./build-item-change";

type BuildAlternativesProps = {
  base: EquipmentSet;
  alternatives: readonly BuildAlternative[];
  itemsById: ReadonlyMap<number, CatalogItemDtoOutput>;
};

export function BuildAlternatives({
  base,
  alternatives,
  itemsById,
}: BuildAlternativesProps) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-medium text-muted-foreground">
        {t("buildFinder.alternatives.title")}
      </h3>
      <p className="text-xs text-pretty text-muted-foreground">
        {t("buildFinder.alternatives.hint")}
      </p>
      {alternatives.map(({ availability, set, winRate }) => (
        <div
          key={availability}
          className="flex flex-col gap-2 rounded-md border border-border p-2.5"
        >
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
            <span className="font-medium">
              {t(`buildFinder.alternatives.${availability}`)}
            </span>
            <span className="text-muted-foreground tabular-nums">
              {t("buildFinder.alternatives.winRate", {
                winRate: formatShare(winRate),
              })}
            </span>
          </p>
          <ul className="flex flex-col gap-2">
            {changedSlots(base, set).map((slotId) => (
              <BuildItemChange
                key={slotId}
                slotId={slotId}
                from={buildItemSide(base, slotId, itemsById)}
                to={buildItemSide(set, slotId, itemsById)}
              />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
