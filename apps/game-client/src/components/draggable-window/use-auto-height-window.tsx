import { useState } from "react";
import { useWindowsStore } from "@/store/windows.store";
import { WindowMaxHeightAction } from "./window-max-height-action";

type AutoHeightWindowId =
  | "battle-pings"
  | "loot-split"
  | "notifications"
  | "npc-detector";

export const useAutoHeightWindow = (id: AutoHeightWindowId) => {
  const defaultHeight = useWindowsStore((state) => state[id].size.height);

  const storedMaxContentHeight = useWindowsStore(
    (state) => state[id].maxContentHeight,
  );

  const setMaxContentHeight = useWindowsStore(
    (state) => state.setMaxContentHeight,
  );

  const [isMaxHeightAdjustmentArmed, setIsMaxHeightAdjustmentArmed] =
    useState(false);

  const maxContentHeight = storedMaxContentHeight ?? defaultHeight;

  return {
    id,
    actions: (
      <WindowMaxHeightAction
        currentMaxHeight={maxContentHeight}
        isArmed={isMaxHeightAdjustmentArmed}
        onClick={() => setIsMaxHeightAdjustmentArmed((armed) => !armed)}
      />
    ),
    heightMode: "auto-up-to-max" as const,
    maxContentHeight,
    isMaxHeightAdjustmentArmed,
    onMaxHeightAdjustmentArmedChange: setIsMaxHeightAdjustmentArmed,
    onMaxContentHeightChange: (height: number) =>
      setMaxContentHeight(id, height),
  };
};
