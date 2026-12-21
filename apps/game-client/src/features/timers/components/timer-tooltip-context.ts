import type { TooltipHandle } from "@/components/ui/primitives/tooltip-handle";
import { createContext, useContext } from "react";

export const TimerTooltipContext = createContext<TooltipHandle<string> | null>(
  null,
);

export const useTimerTooltipHandle = () => {
  const handle = useContext(TimerTooltipContext);

  if (!handle) {
    throw new Error("useTimerTooltipHandle requires TimerGridPopups");
  }

  return handle;
};
