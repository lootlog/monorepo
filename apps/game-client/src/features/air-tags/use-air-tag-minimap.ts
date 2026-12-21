import { useEffect } from "react";
import { useTranslation } from "@/i18n/translation";
import { useCurrentGameAccountPreferences } from "@/lib/settings-persistence/use-game-account-preferences";
import { useGameStore } from "@/store/game.store";
import { airTagMinimapController } from "./air-tag-minimap-controller";

export const useAirTagMinimap = (): void => {
  const { t } = useTranslation("settings");
  const { data: preferences } = useCurrentGameAccountPreferences();

  const isNewInterface = useGameStore(
    (state) => state.game?.interface === "ni",
  );

  const enabled = isNewInterface && preferences?.airTags.minimap === true;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- enables the air tag layer on Margonem's minimap
  useEffect(() => {
    airTagMinimapController.setEnabled(enabled, {
      seen: (seconds) => t("airTags.minimapSeen", { seconds }),
    });
  }, [enabled, t]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- removes the air tag layer from Margonem's minimap on unmount
  useEffect(
    () => () => airTagMinimapController.setEnabled(false, { seen: String }),
    [],
  );
};
