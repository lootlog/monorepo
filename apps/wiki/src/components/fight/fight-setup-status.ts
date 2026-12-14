import type { FightBlocker } from "@/hooks/use-fighter-profile";
import { t } from "@/i18n/messages";

export const fightSetupStatus = (
  blocker: FightBlocker | null,
  progress: number | null,
) =>
  progress === null
    ? t(`fightPage.${blocker ?? "notSimulated"}`)
    : t("fightPage.runningShare", { share: Math.round(progress * 100) });
