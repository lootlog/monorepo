import type { RuntimeIngressSnapshot } from "@/lib/margonem-runtime/runtime.types";
import { useGameStore } from "@/store/game.store";
import { useNpcsStore } from "@/store/npcs.store";
import { useOthersStore } from "@/store/others.store";
import type { BattleWarriorsWithAccountId } from "@/store/game-store/battle.store";
import { type W, isCompleteBattleWarrior } from "@lootlog/margonem/game-events";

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

export const mergeBattleWarriorPatches = (
  warriors: Readonly<W>,
  currentWarriors: BattleWarriorsWithAccountId,
  ingress: RuntimeIngressSnapshot | undefined,
  continuesBattle: boolean,
) => {
  const mergedWarriors: BattleWarriorsWithAccountId = {
    ...currentWarriors,
  };

  for (const key of Object.keys(warriors)) {
    const warrior = warriors[key];

    if (!warrior) continue;
    const currentWarrior = currentWarriors[key];
    const modernHpPercentage = getModernHpPercentage(warrior, currentWarrior);

    const accountId =
      currentWarrior?.accountId ?? resolveAccountId(key, ingress);

    const merged = currentWarrior ? { ...currentWarrior, ...warrior } : warrior;

    if (!isCompleteBattleWarrior(merged)) continue;

    const mergedWarrior: BattleWarriorsWithAccountId[string] = {
      originalId: merged.originalId,
      name: merged.name,
      prof: merged.prof,
      icon: merged.icon,
      lvl: merged.lvl,
      team: merged.team,
      hp: merged.hp,
      accountId,
      id: merged.id ?? Number(key),
      wt: merged.wt ?? 0,
      type: merged.type ?? (key.startsWith("-") ? 2 : 0),
      hpp: modernHpPercentage ?? parseNumericHpValue(merged.hpp) ?? undefined,
    };

    mergedWarriors[key] = mergedWarrior;

    if (key.startsWith("-")) {
      const runtimeId = mergedWarrior.originalId;

      mergedWarrior.mapNpc =
        (continuesBattle ? currentWarrior?.mapNpc : undefined) ??
        ingress?.npcsById[runtimeId] ??
        useNpcsStore.getState().getMapNpc(runtimeId) ??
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
