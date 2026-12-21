import { t } from "@/i18n/messages";
import type { BuildMatchup } from "@/lib/build-finder/build-substitutes";

export const buildMatchupName = ({
  opponent: { profession, level },
  archetype,
}: BuildMatchup) =>
  !profession
    ? t("buildFinder.tile.noProfession")
    : archetype
      ? t("buildFinder.matchups.archetypeOpponent", {
          profession: t(`filters.professions.${profession}`),
          archetype: t(`referenceBuilds.archetypes.${archetype}`),
          level: level ?? 0,
        })
      : t("buildFinder.matchups.opponent", {
          profession: t(`filters.professions.${profession}`),
          level: level ?? 0,
        });
