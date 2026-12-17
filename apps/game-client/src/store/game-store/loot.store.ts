import { create } from "zustand";

type LootSubmission = Promise<number | null>;

interface LootState {
  lastLootId: number | null;
  pendingLoot: LootSubmission | null;
}

interface LootActions {
  setLastLootId: (id: number | null) => void;
  trackLootSubmission: (submission: LootSubmission) => void;
  settleLootSubmission: (submission: LootSubmission, id: number | null) => void;
}

export const useLootStore = create<LootState & LootActions>((set, get) => ({
  lastLootId: null,
  pendingLoot: null,

  setLastLootId: (lastLootId) => set({ lastLootId, pendingLoot: null }),

  trackLootSubmission: (pendingLoot) => set({ lastLootId: null, pendingLoot }),

  settleLootSubmission: (submission, lastLootId) => {
    if (get().pendingLoot === submission)
      set({ lastLootId, pendingLoot: null });
  },
}));
