import { groupBy } from "es-toolkit";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { formatShare } from "@/components/fight/fight-stat-rows";
import { t } from "@/i18n/messages";
import { buildItemSide } from "@/lib/build-finder/build-item-side";
import type { BuildMatchup } from "@/lib/build-finder/build-substitutes";
import { BuildItemChange } from "./build-item-change";
import { BuildItemChangeList } from "./build-item-change-list";

type BuildSubstitutesProps = {
  base: EquipmentSet;
  matchups: readonly BuildMatchup[];
  itemsById: ReadonlyMap<number, CatalogItemDtoOutput>;
};

const swapsOf = ({ substitute }: BuildMatchup) =>
  substitute
    ? substitute.slots
        .map((slotId) => `${slotId}:${substitute.set.items[slotId]}`)
        .join()
    : "";

export function BuildSubstitutes({
  base,
  matchups,
  itemsById,
}: BuildSubstitutesProps) {
  const groups = Object.entries(
    groupBy(
      matchups.filter(({ substitute }) => substitute !== null),
      swapsOf,
    ),
  );

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-medium text-muted-foreground">
        {t("buildFinder.substitutes.title")}
      </h3>
      {groups.length === 0 ? (
        <p className="text-xs text-pretty text-muted-foreground">
          {t("buildFinder.substitutes.none")}
        </p>
      ) : null}
      {groups.map(([swaps, group]) => {
        const substitute = group[0]?.substitute;

        return substitute ? (
          <div
            key={swaps}
            className="flex flex-col gap-2 rounded-md border border-border p-2.5"
          >
            <p className="text-xs text-pretty">
              {group
                .map(({ opponent, proposed, substitute: swapped }) =>
                  t("buildFinder.substitutes.gain", {
                    profession: opponent.profession
                      ? t(`filters.professions.${opponent.profession}`)
                      : "",
                    from: formatShare(proposed),
                    to: formatShare(swapped?.winRate ?? proposed),
                  }),
                )
                .join(" · ")}
            </p>
            <BuildItemChangeList
              fromLabel={t("buildFinder.changeColumns.proposed")}
              toLabel={t("buildFinder.changeColumns.substitute")}
            >
              {substitute.slots.map((slotId) => (
                <BuildItemChange
                  key={slotId}
                  slotId={slotId}
                  from={buildItemSide(base, slotId, itemsById)}
                  to={buildItemSide(substitute.set, slotId, itemsById)}
                />
              ))}
            </BuildItemChangeList>
          </div>
        ) : null;
      })}
    </section>
  );
}
