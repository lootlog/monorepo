import { useGlobalStore } from "@/store/global.store";

import { margonemRuntimeBridge } from "@/lib/margonem-runtime/margonem-runtime-bridge";
import { useEffect, useRef } from "react";
import { installCharacterTooltipTransforms } from "@/lib/margonem-tooltips/patcher";
import { installWeaponKillsTooltips } from "@/lib/margonem-tooltips/weapon-kills";
import { runtimeEventPipeline } from "@/lib/margonem-runtime/runtime-event-pipeline";
import { runtimeStateProjection } from "@/lib/margonem-runtime/runtime-state-projection";
import { runtimeInteractionCoordinator } from "@/lib/margonem-runtime/runtime-interaction-coordinator";
import { isMargonemRuntimeReady } from "@/lib/margonem-runtime/runtime-adapter";
import { markBootMilestone } from "@/lib/boot-timing";

export const useInit = () => {
  const setGameState = useGlobalStore((state) => state.setGameState);
  const initialized = useRef(false);
  const cleanupTooltipTransforms = useRef<(() => void) | null>(null);
  const cleanupWeaponKillsTooltips = useRef<(() => void) | null>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- installs the Margonem runtime bridges and initializes the game state once the runtime is ready
  useEffect(() => {
    const checkAndInitialize = () => {
      if (initialized.current) {
        return false;
      }

      const isGameLoaded = isMargonemRuntimeReady();

      if (!isGameLoaded) {
        return false;
      }

      if (!runtimeStateProjection.bootstrap()) return false;

      initialized.current = true;
      markBootMilestone("game-initialized");
      setGameState({
        gameInitialized: true,
      });

      runtimeEventPipeline.setReady(true);
      cleanupTooltipTransforms.current = installCharacterTooltipTransforms();
      cleanupWeaponKillsTooltips.current = installWeaponKillsTooltips();

      return true;
    };

    runtimeEventPipeline.install();
    runtimeInteractionCoordinator.install();
    margonemRuntimeBridge.install();

    margonemRuntimeBridge.setGameInitCallback(() => {
      if (!initialized.current) {
        return checkAndInitialize();
      }

      return false;
    });
    checkAndInitialize();

    return () => {
      initialized.current = false;
      cleanupTooltipTransforms.current?.();
      cleanupTooltipTransforms.current = null;
      cleanupWeaponKillsTooltips.current?.();
      cleanupWeaponKillsTooltips.current = null;
      runtimeInteractionCoordinator.cleanup();
      runtimeEventPipeline.cleanup();
      runtimeStateProjection.cleanup();
      margonemRuntimeBridge.cleanup();
    };
  }, [setGameState]);
};
