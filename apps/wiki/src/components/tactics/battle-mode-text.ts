import type { BattleTactics } from "@lootlog/domain/battle-tactics";
import { t } from "@/i18n/messages";

export const battleModeText = (tactics: BattleTactics) =>
  tactics.mode === "rules"
    ? t("battleModes.summary.rules", {
        fallback: t(`battleModes.fallback.${tactics.fallback}`),
      })
    : t(`battleModes.summary.${tactics.mode}`);
