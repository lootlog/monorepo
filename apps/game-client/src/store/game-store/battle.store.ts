import type { RuntimeNpc } from "@/lib/margonem-runtime/runtime.types";
import { create } from "zustand";
import type { GameEvent, WarriorSnapshot } from "@lootlog/margonem/game-events";

export const MAX_BATTLE_CAPTURE_EVENTS = 10_000;

export const MAX_BATTLE_CAPTURE_BYTES = 5 * 1024 * 1024;

const BATTLE_LOOT_ARRIVAL_WINDOW_MS = 60_000;

const clearCapturedEvents = (events: GameEvent[]) => {
  events.length = 0;
};

export type BattleWarriorsWithAccountId = Record<
  string,
  Omit<WarriorSnapshot, "hpp"> & {
    id: number;
    wt: number;
    type: number;
    hpp?: number;
    accountId?: number;
    mapNpc?: RuntimeNpc | null;
  }
>;

interface BattleState {
  events: GameEvent[];
  battleState: "idle" | "in-battle";
  battleWarriors: BattleWarriorsWithAccountId;
  unclaimedLootBattleEndedAt: number | null;
}

interface BattleActions {
  applyBatch: (batch: {
    battleState?: BattleState["battleState"];
    battleWarriors?: BattleWarriorsWithAccountId | null;
    unclaimedLootBattleEndedAt?: number | null;
  }) => void;
  claimBattleLoot: (now: number) => boolean;
  addEvent: (event: GameEvent) => boolean;
  clearEvents: () => void;
  getCaptureSnapshot: () => {
    bytes: number;
    events: GameEvent[];
    overflowed: boolean;
    turns: string[];
  };
  endBattle: () => void;
  updateBattleWarriors: (warriors: BattleWarriorsWithAccountId | null) => void;
}

export const useBattleStore = create<BattleState & BattleActions>(
  (set, get) => {
    let capturedBytes = 0;
    let capturedTurns: string[] = [];
    let captureOverflowed = false;

    const overflowCapture = () => {
      captureOverflowed = true;
      clearCapturedEvents(get().events);
      capturedTurns = [];
    };

    return {
      events: [],
      battleState: "idle",
      battleWarriors: {},
      unclaimedLootBattleEndedAt: null,

      applyBatch: (batch) =>
        set((state) => {
          const nextState: Partial<BattleState> = {};

          if (
            batch.battleState !== undefined &&
            batch.battleState !== state.battleState
          ) {
            nextState.battleState = batch.battleState;
          }

          if (batch.battleWarriors !== undefined) {
            const battleWarriors = batch.battleWarriors
              ? batch.battleWarriors
              : {};

            if (battleWarriors !== state.battleWarriors) {
              nextState.battleWarriors = battleWarriors;
            }
          }

          if (
            batch.unclaimedLootBattleEndedAt !== undefined &&
            batch.unclaimedLootBattleEndedAt !==
              state.unclaimedLootBattleEndedAt
          ) {
            nextState.unclaimedLootBattleEndedAt =
              batch.unclaimedLootBattleEndedAt;
          }

          return Object.keys(nextState).length > 0 ? nextState : state;
        }),

      claimBattleLoot: (now) => {
        const endedAt = get().unclaimedLootBattleEndedAt;

        if (endedAt === null) return false;

        set({ unclaimedLootBattleEndedAt: null });

        return now - endedAt <= BATTLE_LOOT_ARRIVAL_WINDOW_MS;
      },

      addEvent: (event) => {
        if (captureOverflowed) return false;

        let eventBytes: number;

        try {
          eventBytes = JSON.stringify(event).length * 2;
        } catch {
          overflowCapture();

          return false;
        }

        const events = get().events;

        if (
          events.length >= MAX_BATTLE_CAPTURE_EVENTS ||
          capturedBytes + eventBytes > MAX_BATTLE_CAPTURE_BYTES
        ) {
          overflowCapture();

          return false;
        }

        events.push(event);
        capturedBytes += eventBytes;

        if (event.f?.m) {
          capturedTurns.push(...event.f.m);
        }

        return true;
      },

      clearEvents: () => {
        capturedBytes = 0;
        clearCapturedEvents(get().events);
        capturedTurns = [];
        captureOverflowed = false;
      },

      getCaptureSnapshot: () => ({
        bytes: capturedBytes,
        events: [...get().events],
        overflowed: captureOverflowed,
        turns: [...capturedTurns],
      }),

      endBattle: () => set({ battleState: "idle" }),

      updateBattleWarriors: (warriors) =>
        set((state) => {
          if (!warriors) {
            return { battleWarriors: {} };
          }

          const updatedWarriors = { ...state.battleWarriors };
          Object.entries(warriors).forEach(([key, warrior]) => {
            updatedWarriors[key] = { ...updatedWarriors[key], ...warrior };
          });

          return { battleWarriors: updatedWarriors };
        }),
    };
  },
);
