import type { PatrolRequest } from "@lootlog/protocol/realtime";
import { create } from "zustand";
import { useWindowsStore } from "@/store/windows.store";
import type { TimerWithTimeLeft } from "@/features/timers/utils/timers-utils";

export type EventTargetRef = {
  guildId: string;
  world: string;
  eventId: string;
  heroId: string;
};

export type Monster = EventTargetRef & {
  id: string;
  name: string;
  eventName: string;
};

type Selection = {
  timer?: Pick<TimerWithTimeLeft, "guildId" | "world" | "npcId" | "timerKey">;
  guildId?: string;
  targetId?: string;
  secondaryId?: string;
};

export const useEventSelection = create<Selection>(() => ({}));

export function openTimerPatrol(timer: TimerWithTimeLeft) {
  const { guildId, world, npcId, timerKey } = timer;

  useEventSelection.setState({
    guildId,
    timer: { guildId, world, npcId, timerKey },
    targetId: undefined,
    secondaryId: undefined,
  });
  useWindowsStore.getState().openAndFocus("events");
}

export const supportsPatrol = (
  type: string,
): type is (typeof PatrolRequest.Type)["npcType"] =>
  type === "HERO" ||
  type === "EVENT_HERO" ||
  type === "ELITE2" ||
  type === "TITAN";
