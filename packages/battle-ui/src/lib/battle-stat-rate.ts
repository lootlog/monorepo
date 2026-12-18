import type {
  NumericWarriorStat,
  Warrior,
} from "@lootlog/battle-processor/warrior";

type RateWarrior = Pick<Warrior, NumericWarriorStat>;

const STAT_RATE_BASES: Partial<Record<NumericWarriorStat, NumericWarriorStat>> =
  {
    criticalHits: "attacks",
    armorPierces: "attacks",
    evasions: "attacksReceived",
    blocks: "attacksReceived",
    counters: "attacksReceived",
  };

export const withStatRate = (
  text: string,
  warrior: RateWarrior,
  stat: NumericWarriorStat,
): string => {
  const base = STAT_RATE_BASES[stat];
  const total = base ? warrior[base] : 0;

  return total > 0
    ? `${text} (${Math.round((warrior[stat] / total) * 100)}%)`
    : text;
};
