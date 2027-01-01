import { recordKeys } from "@/utils/record-keys";
import type { GameNpc } from "@lootlog/margonem/npcs";
import { create } from "zustand";

export type GameNpcWithLocation = Omit<GameNpc, "tpl" | "actions" | "grp"> & {
  location: string;
  notificationSentAt: number | null;
  entranceClosesAt?: number;
};

type AddNpcOptions = {
  highlightOnExisting?: boolean;
};

export interface NpcDetectorState {
  npcs: GameNpcWithLocation[];
  activeDetectionAnimations: Record<number, number>;
  latestDetectionAnimationCycle: number;
  removeNpc: (npcId: number | number[]) => void;
  addNpc: (
    npc: GameNpcWithLocation | GameNpcWithLocation[],
    options?: AddNpcOptions,
  ) => void;
  clearNpcs: () => void;
  setNpcStates: (
    updates: readonly {
      npcId: number;
      npc: Partial<GameNpcWithLocation>;
    }[],
  ) => void;
  clearDetectionAnimations: (
    expired: readonly { npcId: number; cycle: number }[],
  ) => void;
}

const hasNpcFieldChange = (
  npc: GameNpcWithLocation,
  update: Partial<GameNpcWithLocation>,
) => {
  for (const key of recordKeys(update)) {
    if (update[key] !== npc[key]) return true;
  }

  return false;
};

export const useNpcDetectorStore = create<NpcDetectorState>()((set) => ({
  npcs: [],
  activeDetectionAnimations: {},
  latestDetectionAnimationCycle: 0,
  addNpc: (npc, options) =>
    set((state) => {
      const newNpcs = Array.isArray(npc) ? npc : [npc];

      if (newNpcs.length === 0) return state;

      const shouldAnimateIncoming = options?.highlightOnExisting ?? false;

      const detectionAnimationCycle = shouldAnimateIncoming
        ? state.latestDetectionAnimationCycle + 1
        : state.latestDetectionAnimationCycle;

      const npcById = new Map(
        state.npcs.map((currentNpc) => [currentNpc.id, currentNpc]),
      );

      const originalNpcIds = state.npcs.map((currentNpc) => currentNpc.id);
      const newNpcIds: number[] = [];
      const incomingNpcIds: number[] = [];

      const activeDetectionAnimations = shouldAnimateIncoming
        ? {}
        : state.activeDetectionAnimations;

      for (const incomingNpc of newNpcs) {
        const existingNpc = npcById.get(incomingNpc.id);

        if (!existingNpc) {
          newNpcIds.push(incomingNpc.id);
        }

        npcById.set(
          incomingNpc.id,
          existingNpc ? { ...existingNpc, ...incomingNpc } : incomingNpc,
        );
        incomingNpcIds.push(incomingNpc.id);

        if (shouldAnimateIncoming) {
          activeDetectionAnimations[incomingNpc.id] = detectionAnimationCycle;
        }
      }

      let orderedNpcIds: number[];

      if (shouldAnimateIncoming) {
        const incomingNpcIdSet = new Set<number>();
        const frontNpcIds: number[] = [];

        for (const incomingNpcId of incomingNpcIds.toReversed()) {
          if (incomingNpcIdSet.has(incomingNpcId)) continue;

          incomingNpcIdSet.add(incomingNpcId);
          frontNpcIds.push(incomingNpcId);
        }

        orderedNpcIds = [
          ...frontNpcIds,
          ...originalNpcIds.filter((npcId) => !incomingNpcIdSet.has(npcId)),
        ];
      } else {
        orderedNpcIds = [...newNpcIds.reverse(), ...originalNpcIds];
      }

      return {
        npcs: orderedNpcIds
          .map((npcId) => npcById.get(npcId))
          .filter((npc) => npc !== undefined),
        activeDetectionAnimations,
        latestDetectionAnimationCycle: detectionAnimationCycle,
      };
    }),
  removeNpc: (npcId: number | number[]) =>
    set((state) => {
      const ids = Array.isArray(npcId) ? npcId : [npcId];

      const hasAnimationToRemove = ids.some(
        (id) => state.activeDetectionAnimations[id] !== undefined,
      );

      const npcIds = new Set(ids);

      if (
        !hasAnimationToRemove &&
        !state.npcs.some((npc) => npcIds.has(npc.id))
      )
        return state;

      const activeDetectionAnimations = {
        ...state.activeDetectionAnimations,
      };

      npcIds.forEach((currentNpcId) => {
        delete activeDetectionAnimations[currentNpcId];
      });

      return {
        npcs: state.npcs.filter((npc) => !npcIds.has(npc.id)),
        activeDetectionAnimations,
      };
    }),
  clearNpcs: () =>
    set((state) =>
      state.npcs.length === 0 &&
      Object.keys(state.activeDetectionAnimations).length === 0
        ? state
        : { npcs: [], activeDetectionAnimations: {} },
    ),
  setNpcStates: (updates) =>
    set((state) => {
      if (updates.length === 0) return state;

      const updatesByNpcId = new Map(
        updates.map((update) => [update.npcId, update.npc]),
      );

      let changed = false;

      const npcs = state.npcs.map((npc) => {
        const update = updatesByNpcId.get(npc.id);

        if (!update || !hasNpcFieldChange(npc, update)) return npc;

        changed = true;

        return { ...npc, ...update };
      });

      return changed ? { npcs } : state;
    }),
  clearDetectionAnimations: (expired) =>
    set((state) => {
      let activeDetectionAnimations: Record<number, number> | undefined;

      for (const { npcId, cycle } of expired) {
        if (state.activeDetectionAnimations[npcId] !== cycle) continue;

        activeDetectionAnimations ??= { ...state.activeDetectionAnimations };
        delete activeDetectionAnimations[npcId];
      }

      return activeDetectionAnimations ? { activeDetectionAnimations } : state;
    }),
}));
