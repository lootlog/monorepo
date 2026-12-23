import { create } from "zustand";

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
  guildId?: string;
  targetId?: string;
  secondaryId?: string;
};

export const useEventSelection = create<Selection>(() => ({}));
