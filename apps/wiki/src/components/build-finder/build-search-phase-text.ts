import { t } from "@/i18n/messages";
import type { BuildRunProgress } from "@/lib/build-finder/build-run";

export const buildSearchPhaseText = (progress: BuildRunProgress | null) =>
  progress === null
    ? t("buildFinder.phases.pool")
    : progress.isLearning
      ? t("fightPage.learning")
      : t(`buildFinder.phases.${progress.phase}`);
