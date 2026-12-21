import type {
  RuntimeGameSnapshot,
  RuntimeStatus,
} from "@/lib/margonem-runtime/runtime.types";
import { create } from "zustand";

type GameState = {
  game: RuntimeGameSnapshot | null;
  mapEpoch: number;
  status: RuntimeStatus;
  clearGame: (mapChanged?: boolean) => void;
  replaceGame: (game: RuntimeGameSnapshot, mapChanged?: boolean) => void;
};

function areClansEqual(
  current: RuntimeGameSnapshot["hero"]["clan"],
  incoming: RuntimeGameSnapshot["hero"]["clan"],
): boolean {
  if (current === incoming) return true;

  if (!current || !incoming) return false;

  return (
    current.id === incoming.id &&
    current.name === incoming.name &&
    current.rank === incoming.rank
  );
}

function areGameSnapshotsEqual(
  current: RuntimeGameSnapshot,
  incoming: RuntimeGameSnapshot,
): boolean {
  return (
    current.hero.x === incoming.hero.x &&
    current.hero.y === incoming.hero.y &&
    current.gameVersion === incoming.gameVersion &&
    current.interface === incoming.interface &&
    current.world === incoming.world &&
    current.map.id === incoming.map.id &&
    current.map.name === incoming.map.name &&
    current.map.visibility === incoming.map.visibility &&
    current.map.pvp === incoming.map.pvp &&
    current.hero.accountId === incoming.hero.accountId &&
    current.hero.characterId === incoming.hero.characterId &&
    current.hero.currentHp === incoming.hero.currentHp &&
    current.hero.icon === incoming.hero.icon &&
    current.hero.level === incoming.hero.level &&
    current.hero.dropDestroyLevel === incoming.hero.dropDestroyLevel &&
    current.hero.maxHp === incoming.hero.maxHp &&
    current.hero.name === incoming.hero.name &&
    current.hero.profession === incoming.hero.profession &&
    current.hero.stasis === incoming.hero.stasis &&
    areClansEqual(current.hero.clan, incoming.hero.clan)
  );
}

function freezeGameSnapshot(
  game: RuntimeGameSnapshot,
  previous: RuntimeGameSnapshot | null,
): RuntimeGameSnapshot {
  let clan: RuntimeGameSnapshot["hero"]["clan"];

  if (game.hero.clan) {
    clan =
      game.hero.clan === previous?.hero.clan
        ? previous.hero.clan
        : Object.freeze({ ...game.hero.clan });
  }

  return Object.freeze({
    gameVersion: game.gameVersion,
    hero:
      game.hero === previous?.hero
        ? previous.hero
        : Object.freeze({ ...game.hero, clan }),
    interface: game.interface,
    map:
      game.map === previous?.map
        ? previous.map
        : Object.freeze({ ...game.map }),
    world: game.world,
  });
}

export const useGameStore = create<GameState>()((set) => ({
  game: null,
  mapEpoch: 0,
  status: "uninitialized",
  clearGame: (mapChanged = false) =>
    set((state) => ({
      game: null,
      mapEpoch: mapChanged ? state.mapEpoch + 1 : state.mapEpoch,
      status: "uninitialized",
    })),
  replaceGame: (game, mapChanged = false) =>
    set((state) => {
      const gameUnchanged = Boolean(
        state.game && areGameSnapshotsEqual(state.game, game),
      );

      if (!mapChanged && state.status === "ready" && gameUnchanged) {
        return state;
      }

      let storedGame = state.game;

      if (!gameUnchanged || !storedGame) {
        storedGame = freezeGameSnapshot(game, state.game);
      }

      return {
        game: storedGame,
        mapEpoch: mapChanged ? state.mapEpoch + 1 : state.mapEpoch,
        status: "ready",
      };
    }),
}));
