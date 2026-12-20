import { useEffect } from "react";
import { runtimeEventPipeline } from "@/lib/margonem-runtime/runtime-event-pipeline";
import { restoreLegacyTooltip } from "@/lib/margonem-tooltips/patcher";
import { useCharacterTooltipCatchingGuildsStore } from "@/store/character-tooltip-catching-guilds.store";

export function useCharacterTooltipGameEvents(): void {
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- Margonem runtime event subscription that clears the tooltip target on map change
  useEffect(() => {
    return runtimeEventPipeline.subscribeProjected((envelope) => {
      const event = envelope.raw;

      if (event?.town) {
        useCharacterTooltipCatchingGuildsStore.getState().clearActiveOther();
      }

      if (event?.other) restoreLegacyTooltip(event.other);
    });
  }, []);
}
