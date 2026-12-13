import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { type Fighters, withSettledAi } from "@/lib/fight/fight-run";

type IdleCasts = {
  readonly mine: ReadonlySet<number> | undefined;
  readonly opponent: ReadonlySet<number> | undefined;
};

export const sparringOf = (
  unsettledFightersOf: (set: EquipmentSet) => Fighters | null,
) => {
  let idle: IdleCasts | null = null;

  const fightersOf = (set: EquipmentSet): Fighters | null => {
    const fighters = unsettledFightersOf(set);

    return fighters && idle
      ? {
          ...fighters,
          mine: {
            ...fighters.mine,
            tactics: { ...fighters.mine.tactics, idle: idle.mine },
          },
          opponent: {
            ...fighters.opponent,
            tactics: { ...fighters.opponent.tactics, idle: idle.opponent },
          },
        }
      : fighters;
  };

  const settle = (set: EquipmentSet) => {
    const fighters = unsettledFightersOf(set);

    if (!fighters) return;

    const { mine, opponent } = withSettledAi(fighters);

    idle = { mine: mine.tactics.idle, opponent: opponent.tactics.idle };
  };

  const release = () => {
    idle = null;
  };

  return { fightersOf, settle, release };
};
