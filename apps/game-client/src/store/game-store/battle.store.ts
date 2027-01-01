import type {
  RuntimeGameSnapshot,
  RuntimeNpc,
} from "@/lib/margonem-runtime/runtime.types";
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

export type BattleMap = Pick<RuntimeGameSnapshot["map"], "id" | "name"> & {
  readonly epoch: number;
};

export interface BattleContext {
  battleMap: BattleMap | null;
  battleWarriors: BattleWarriorsWithAccountId;
}

type EndedBattle = BattleContext & { endedAt: number };

export interface BattleState extends BattleContext {
  events: GameEvent[];
  battleState: "idle" | "in-battle";
  unclaimedLootBattle: EndedBattle | null;
}

interface BattleActions {
  applyBatch: (batch: {
    battleMap?: BattleMap | null;
    battleState?: BattleState["battleState"];
    battleWarriors?: BattleWarriorsWithAccountId | null;
    unclaimedLootBattle?: EndedBattle | null;
  }) => void;
  claimBattleLoot: (now: number) => BattleContext | null;
  addEvent: (event: GameEvent) => boolean;
  clearEvents: () => void;
  getCaptureSnapshot: () => {
    bytes: number;
    events: GameEvent[];
    overflowed: boolean;
    turns: string[];
  };
  endBattle: () => void;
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
      battleMap: null,
      battleWarriors: {},
      unclaimedLootBattle: null,

      applyBatch: (batch) =>
        set((state) => {
          const nextState: Partial<BattleState> = {};

          if (
            batch.battleMap !== undefined &&
            batch.battleMap !== state.battleMap
          )
            nextState.battleMap = batch.battleMap;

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
            batch.unclaimedLootBattle !== undefined &&
            batch.unclaimedLootBattle !== state.unclaimedLootBattle
          ) {
            nextState.unclaimedLootBattle = batch.unclaimedLootBattle;
          }

          return Object.keys(nextState).length > 0 ? nextState : state;
        }),

      claimBattleLoot: (now) => {
        const battle = get().unclaimedLootBattle;

        if (!battle) return null;

        set({ unclaimedLootBattle: null });

        return now - battle.endedAt <= BATTLE_LOOT_ARRIVAL_WINDOW_MS
          ? battle
          : null;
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
    };
  },
);
