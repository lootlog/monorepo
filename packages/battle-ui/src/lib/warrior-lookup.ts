import type { BattleWarrior } from "./battle-types";

export const createWarriorLookup = (warriors: readonly BattleWarrior[]) => {
  const byId = new Map(
    warriors.map((warrior) => [warrior.originalId, warrior]),
  );

  return (id: string | null): BattleWarrior | undefined =>
    id === null ? undefined : byId.get(id);
};
