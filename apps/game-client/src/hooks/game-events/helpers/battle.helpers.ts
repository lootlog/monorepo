import type { RuntimeIngressSnapshot } from "@/lib/margonem-runtime/runtime.types";
import { useGameStore } from "@/store/game.store";
import { getBattleMapNpc } from "@/utils/game/get-battle-participants";
import { useOthersStore } from "@/store/others.store";
import type {
  BattleMap,
  BattleState,
  BattleWarriorsWithAccountId,
} from "@/store/game-store/battle.store";
import {
  type GameEvent,
  type W,
  type WarriorSnapshot,
  isCompleteBattleWarrior,
} from "@lootlog/margonem/game-events";

export const parseNumericHpValue = (value: unknown) => {
  if (typeof value === "number") return value;

  if (typeof value === "string") {
    const parsedValue = Number.parseFloat(value);

    return Number.isFinite(parsedValue) ? parsedValue : null;
  }

  return null;
};

export const isWarriorDead = (warrior: BattleWarriorsWithAccountId[string]) => {
  const legacyHpp = parseNumericHpValue(warrior.hpp);

  if (legacyHpp !== null) return legacyHpp <= 0;

  const hpData = warrior.hp;
  const nestedHpp = parseNumericHpValue(hpData?.hpp);

  if (nestedHpp !== null) return nestedHpp <= 0;

  const currentHp = parseNumericHpValue(hpData?.cur);

  if (currentHp !== null) return currentHp <= 0;

  return false;
};

const getModernHpPercentage = (
  warrior: W[string],
  currentWarrior?: BattleWarriorsWithAccountId[string],
) => {
  const hp = warrior.hp;

  if (!hp) return undefined;

  const hpPercentage = parseNumericHpValue(hp.hpp);

  if (hpPercentage !== null) return hpPercentage;

  const currentHp = parseNumericHpValue(hp.cur);

  if (currentHp !== null && currentHp <= 0) return 0;

  const currentHpData = currentWarrior?.hp;
  const maxHp = parseNumericHpValue(hp.max ?? currentHpData?.max);

  if (currentHp !== null && maxHp !== null && maxHp > 0) {
    return (currentHp / maxHp) * 100;
  }

  return undefined;
};

function mergeWarrior(
  key: string,
  warrior: W[string],
  base: WarriorSnapshot,
  accountId: number | undefined,
  modernHpPercentage: number | undefined,
  isNpc: boolean,
): BattleWarriorsWithAccountId[string] {
  return {
    originalId: warrior.originalId ?? base.originalId,
    name: warrior.name ?? base.name,
    prof: warrior.prof ?? base.prof,
    icon: warrior.icon ?? base.icon,
    lvl: warrior.lvl ?? base.lvl,
    team: warrior.team ?? base.team,
    hp: warrior.hp ?? base.hp,
    accountId,
    id: warrior.id ?? base.id ?? Number(key),
    wt: warrior.wt ?? base.wt ?? 0,
    type: warrior.type ?? base.type ?? (isNpc ? 2 : 0),
    hpp:
      modernHpPercentage ??
      parseNumericHpValue(warrior.hpp ?? base.hpp) ??
      undefined,
  };
}

export const mergeBattleWarriorPatches = (
  warriors: Readonly<W>,
  currentWarriors: BattleWarriorsWithAccountId,
  ingress: RuntimeIngressSnapshot | undefined,
  continuesBattle: boolean,
  battleMap: BattleMap | null = null,
) => {
  const mergedWarriors: BattleWarriorsWithAccountId = {
    ...currentWarriors,
  };

  for (const key of Object.keys(warriors)) {
    const warrior = warriors[key];

    if (!warrior) continue;
    const currentWarrior = currentWarriors[key];
    const modernHpPercentage = getModernHpPercentage(warrior, currentWarrior);

    const isNpc = key.startsWith("-");

    const accountId =
      currentWarrior?.accountId ??
      (isNpc ? undefined : resolveAccountId(key, ingress));

    const base = currentWarrior ?? warrior;

    if (!isCompleteBattleWarrior(base)) continue;

    const mergedWarrior = mergeWarrior(
      key,
      warrior,
      base,
      accountId,
      modernHpPercentage,
      isNpc,
    );

    mergedWarriors[key] = mergedWarrior;

    if (isNpc) {
      const runtimeId = mergedWarrior.originalId;

      mergedWarrior.mapNpc =
        (continuesBattle ? currentWarrior?.mapNpc : undefined) ??
        getBattleMapNpc(runtimeId, battleMap, ingress) ??
        null;
    }
  }

  return mergedWarriors;
};

function resolveAccountId(
  key: string,
  ingress: RuntimeIngressSnapshot | undefined,
) {
  const game = ingress?.game ?? useGameStore.getState().game;

  if (key === game?.hero.characterId) return Number(game.hero.accountId);

  const accountId = Number(
    ingress?.othersById[key]?.accountId ??
      useOthersStore.getState().getOther(key)?.accountId,
  );

  return Number.isFinite(accountId) ? accountId : undefined;
}

export type BattleData = NonNullable<GameEvent["f"]>;

export function resolveBattleContext(
  event: GameEvent,
  state: BattleState,
  ingress?: RuntimeIngressSnapshot,
) {
  const { game: currentGame, mapEpoch } = useGameStore.getState();
  const game = ingress?.game ?? currentGame;
  const startsBattle = event.f?.init === "1";
  const battleState = startsBattle ? "in-battle" : state.battleState;

  const pending = startsBattle ? null : state.unclaimedLootBattle;
  const lootBattle = event.loot?.source === "fight" ? pending : null;
  const previous = lootBattle ?? state;

  const battleMap = startsBattle
    ? game && { id: game.map.id, name: game.map.name, epoch: mapEpoch }
    : previous.battleMap;

  const warriors = startsBattle ? {} : previous.battleWarriors;

  const battleWarriors = event.f?.w
    ? mergeBattleWarriorPatches(
        event.f.w,
        warriors,
        ingress,
        !startsBattle &&
          (state.battleState === "in-battle" || lootBattle !== null),
        battleMap,
      )
    : warriors;

  const unclaimedLootBattle =
    lootBattle && event.f?.w ? { ...lootBattle, battleWarriors } : pending;

  return {
    game,
    startsBattle,
    battleState,
    battleMap,
    battleWarriors,
    unclaimedLootBattle,
  };
}

export const getBattleEnding = (
  battleData: BattleData,
  startsBattle: boolean,
): "ended" | "left" | null => {
  if (battleData.endBattle === 1) return "ended";

  return battleData.close !== undefined && !startsBattle ? "left" : null;
};

export const restartsCapturedBattle = (
  battleData: BattleData,
  capturedTurns: readonly string[],
  warriors: BattleWarriorsWithAccountId,
): boolean => {
  if (capturedTurns.length > 0) {
    const turns = battleData.m ?? [];

    return capturedTurns.every((turn, index) => turns[index] === turn);
  }

  return Object.keys(warriors).every(
    (key) => !key.startsWith("-") || battleData.w?.[key] !== undefined,
  );
};
