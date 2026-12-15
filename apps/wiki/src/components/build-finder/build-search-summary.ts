import { formatNumber } from "@lootlog/domain/locale";
import { t } from "@/i18n/messages";
import { poolMinLevel } from "@/lib/build-finder/build-pool";
import type { BuildRival } from "@/lib/build-finder/build-run";
import type { BuildSettings } from "@/lib/build-finder/build-settings";
import type { FightSide } from "@/lib/fight/fight-run";

const SCOPE = ["equipment", "skills", "mastery"] as const;

export const buildSearchSummary = (
  side: FightSide,
  against: BuildRival,
  settings: BuildSettings,
  level: number | null,
) => {
  const scope = SCOPE.flatMap((part) =>
    settings[part] ? [t(`buildFinder.summary.scopeParts.${part}`)] : [],
  );

  const { all, slots } = settings.items;
  const exceptions = Object.keys(slots).length;

  const rules = [
    all.withoutEvents ? t("buildFinder.summary.withoutEvents") : "",
    all.withoutRetired ? t("buildFinder.summary.withoutRetired") : "",
    exceptions > 0
      ? t("buildFinder.summary.slotExceptions", { count: exceptions })
      : "",
  ].join("");

  return [
    `${t(`buildFinder.summary.who.${side}`)} ${t(`buildFinder.summary.against.${against === "references" ? against : side}`)}.`,
    t("buildFinder.summary.scope", {
      scope:
        scope.length > 0 ? scope.join(", ") : t("buildFinder.summary.nothing"),
    }),
    settings.equipment
      ? t("buildFinder.summary.items", {
          min: all.minLevel ?? poolMinLevel(level) ?? 1,
          max: all.maxLevel ?? level ?? 300,
          rules,
        })
      : "",
    settings.equipment && settings.lockedSlots.length > 0
      ? t("buildFinder.summary.locked", {
          slots: settings.lockedSlots
            .map((slotId) => t(`slots.${slotId}`).toLowerCase())
            .join(", "),
        })
      : "",
    settings.equipment && settings.maxItemChanges !== null
      ? t("buildFinder.summary.itemLimit", { count: settings.maxItemChanges })
      : "",
    settings.equipment && all.excludedItems.length > 0
      ? t("buildFinder.summary.excludedItems", {
          count: all.excludedItems.length,
        })
      : "",
    t("buildFinder.summary.runs", { runs: formatNumber(settings.runs) }),
  ]
    .filter(Boolean)
    .join(" ");
};
