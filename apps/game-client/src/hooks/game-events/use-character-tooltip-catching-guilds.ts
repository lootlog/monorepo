import { useEffect } from "react";
import { characterTooltipCatchingGuildsCoordinator } from "@/lib/character-tooltip-catching-guilds-coordinator";
import { appendCatchingGuildsTooltipSection } from "@/lib/margonem-tooltips/catching-guilds";
import { refreshActiveOtherTooltip } from "@/lib/margonem-tooltips/patcher";
import { characterTooltipTransforms } from "@/lib/margonem-tooltips/registry";
import { useCharacterTooltipCatchingGuildsStore } from "@/store/character-tooltip-catching-guilds.store";
import { useOnlineCharacterOwnersStore } from "@/store/online-character-owners.store";
import {
  EMPTY_SHIFT_VIEW_RECORD,
  useShiftCatchingGuildsGuildId,
} from "./use-shift-catching-guilds-guild-id";

function refreshActiveOtherTooltipIfCurrent(key: string): void {
  const state = useCharacterTooltipCatchingGuildsStore.getState();

  if (state.isShiftPressed && state.activeTarget?.key === key) {
    refreshActiveOtherTooltip();
  }
}

export function useCharacterTooltipCatchingGuilds(): void {
  const isShiftPressed = useCharacterTooltipCatchingGuildsStore(
    (state) => state.isShiftPressed,
  );

  const guildId = useShiftCatchingGuildsGuildId();
  const active = guildId !== null;

  const activeOther = useCharacterTooltipCatchingGuildsStore((state) =>
    active ? state.activeOther : null,
  );

  const activeTarget = useCharacterTooltipCatchingGuildsStore((state) =>
    active ? state.activeTarget : null,
  );

  const activeEntry = useCharacterTooltipCatchingGuildsStore((state) =>
    activeTarget ? state.entriesByKey[activeTarget.key] : undefined,
  );

  const ownersByCharacterKey = useOnlineCharacterOwnersStore((state) =>
    active ? state.ownersByCharacterKey : EMPTY_SHIFT_VIEW_RECORD,
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- registers the catching guilds section in Margonem's character tooltips
  useEffect(() => {
    return characterTooltipTransforms.register(
      appendCatchingGuildsTooltipSection,
    );
  }, []);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- shift key listeners that refresh the open Margonem tooltip
  useEffect(() => {
    const updateShiftPressed = (isShiftPressed: boolean) => {
      useCharacterTooltipCatchingGuildsStore
        .getState()
        .setShiftPressed(isShiftPressed);
      refreshActiveOtherTooltip();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Shift") return;

      if (event.repeat) return;

      updateShiftPressed(true);
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key !== "Shift") return;

      updateShiftPressed(false);
    };

    const handleWindowBlur = () => {
      updateShiftPressed(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp, true);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp, true);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, []);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- publishes the hovered character to the tooltip store
  useEffect(() => {
    if (!active || !activeOther) return;

    useCharacterTooltipCatchingGuildsStore
      .getState()
      .setActiveOther(activeOther);
  }, [active, activeOther, ownersByCharacterKey]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- prioritizes the hovered character and refreshes its Margonem tooltip
  useEffect(() => {
    if (!activeOther || !activeTarget) return;

    characterTooltipCatchingGuildsCoordinator.prioritize(activeTarget);
    refreshActiveOtherTooltipIfCurrent(activeTarget.key);
  }, [activeOther, activeTarget, guildId]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- refreshes the Margonem tooltip when its entry loads while shift is held
  useEffect(() => {
    if (!isShiftPressed || !activeTarget || !activeEntry) return;

    refreshActiveOtherTooltipIfCurrent(activeTarget.key);
  }, [activeEntry, activeTarget, isShiftPressed]);
}
