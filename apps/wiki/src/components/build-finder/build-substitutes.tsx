import { buildMatchupName } from "./build-matchup-name";
import { groupBy } from "es-toolkit";
import type { CatalogItemDto } from "@lootlog/client/catalog";
import {
  encodeEquipmentSet,
  type EquipmentSet,
} from "@lootlog/domain/equipment-set";
import { formatShare } from "@/components/fight/fight-stat-rows";
import { t } from "@/i18n/messages";
import { buildItemSide } from "@/lib/build-finder/build-item-side";
import type { BuildMatchup } from "@/lib/build-finder/build-substitutes";
import { BuildItemChange } from "./build-item-change";
import { BuildItemChangeList } from "./build-item-change-list";

type BuildSubstitutesProps = {
  base: EquipmentSet;
  proposed: boolean;
  matchups: readonly BuildMatchup[];
  itemsById: ReadonlyMap<number, CatalogItemDto>;
};

const swapsOf = ({ substitute }: BuildMatchup) =>
  substitute ? encodeEquipmentSet(substitute.set) : "";

export function BuildSubstitutes({
  base,
  proposed,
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
            className="flex flex-col gap-2 border-t border-border/60 pt-2.5"
          >
            <p className="text-xs text-pretty">
              {group
                .map((matchup) =>
                  t("buildFinder.substitutes.gain", {
                    profession: buildMatchupName(matchup),
                    from: formatShare(matchup.proposed),
                    to: formatShare(
                      matchup.substitute?.winRate ?? matchup.proposed,
                    ),
                  }),
                )
                .join(" · ")}
            </p>
            <BuildItemChangeList
              fromLabel={t(
                proposed
                  ? "buildFinder.changeColumns.proposed"
                  : "buildFinder.changeColumns.current",
              )}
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
