import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { formatNumber } from "@lootlog/domain/locale";
import { t } from "@/i18n/messages";
import { poolMinLevel } from "@/lib/build-finder/build-pool";
import type { BuildRival } from "@/lib/build-finder/build-run";
import {
  hasOpponentCounts,
  tunesItems,
  type BuildSettings,
} from "@/lib/build-finder/build-settings";
import type { FightSide } from "@/lib/fight/fight-run";

const SCOPE = [
  "equipment",
  "bonuses",
  "symbols",
  "skills",
  "mastery",
  "ai",
] as const;

export const buildScopeSummary = (settings: BuildSettings) =>
  [
    settings.quickSearch && (settings.equipment || settings.skills)
      ? t("buildFinder.quickSearch")
      : "",
    settings.startFromScratch ? t("buildFinder.presets.scratch") : "",
    ...SCOPE.flatMap((part) =>
      (settings[part] ?? settings.equipment)
        ? [t(`buildFinder.summary.scopeParts.${part}`)]
        : [],
    ),
  ]
    .filter(Boolean)
    .join(" · ");

const opponentSummary = ({ opponentCounts }: BuildSettings) =>
  hasOpponentCounts(opponentCounts)
    ? t("buildFinder.counts.summary", {
        counts: PROFESSION_SHORTNAMES.flatMap((profession) => {
          const count = opponentCounts?.[profession];

          return count
            ? [
                `${t(`filters.professions.${profession}`)} × ${formatNumber(count)}`,
              ]
            : [];
        }).join(", "),
      })
    : t("buildFinder.counts.equal");

const itemListsSummary = ({ items: { all } }: BuildSettings) => [
  all.availableOnly
    ? t("buildFinder.summary.available", {
        count: all.availableItems?.length ?? 0,
      })
    : "",
  all.excludedItems.length > 0
    ? t("buildFinder.summary.excludedItems", {
        count: all.excludedItems.length,
      })
    : "",
];

export const buildSearchSummary = (
  side: FightSide,
  against: BuildRival,
  settings: BuildSettings,
  level: number | null,
) => {
  const scope = buildScopeSummary(settings);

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
    against === "references" ? opponentSummary(settings) : "",
    t("buildFinder.summary.scope", {
      scope: scope || t("buildFinder.summary.nothing"),
    }),
    settings.equipment
      ? t("buildFinder.summary.items", {
          min: all.minLevel ?? poolMinLevel(level) ?? 1,
          max: all.maxLevel ?? level ?? 300,
          rules,
        })
      : "",
    tunesItems(settings) &&
    !settings.startFromScratch &&
    settings.lockedSlots.length > 0
      ? t("buildFinder.summary.locked", {
          slots: settings.lockedSlots
            .map((slotId) => t(`slots.${slotId}`).toLowerCase())
            .join(", "),
        })
      : "",
    settings.equipment &&
    !settings.startFromScratch &&
    settings.maxItemChanges !== null
      ? t("buildFinder.summary.itemLimit", { count: settings.maxItemChanges })
      : "",
    ...(settings.equipment ? itemListsSummary(settings) : []),
    t("buildFinder.summary.runs", { runs: formatNumber(settings.runs) }),
  ]
    .filter(Boolean)
    .join(" ");
};
