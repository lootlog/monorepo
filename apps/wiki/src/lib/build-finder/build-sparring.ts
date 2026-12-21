import {
  type EquipmentSet,
  encodeEquipmentSet,
} from "@lootlog/domain/equipment-set";
import type { FightSettler } from "@/lib/fight/fight-scorer";
import type { AiPolicy } from "@/lib/fight/fight-skills";
import type { FightScore, Fighters } from "@/lib/fight/fight-run";

export type BuildVerdict = {
  readonly current: FightScore;
  readonly proposed: FightScore;
  readonly sparring: {
    readonly boost: number;
    readonly current: FightScore;
    readonly proposed: FightScore;
  } | null;
  readonly improves: boolean;
};

type FightersOf = (set: EquipmentSet) => Fighters | null;

const MEANINGFUL_GAIN = 0.01;

const MEANINGFUL_MARGIN_GAIN = 0.02;

const improves = (proposed: FightScore, current: FightScore) => {
  const gain = proposed.winRate - current.winRate;

  return (
    gain >= MEANINGFUL_GAIN ||
    (gain >= 0 && proposed.margin - current.margin >= MEANINGFUL_MARGIN_GAIN)
  );
};

type Policies = {
  readonly mine: AiPolicy | undefined;
  readonly opponent: AiPolicy | undefined;
};

const BOOST_STEP = 1.2;

const MAX_BOOST = BOOST_STEP ** 12;

export const sparringOf = (plainFightersOf: FightersOf) => {
  let policies: Policies | null = null;
  let boost = 1;

  const toughFightersOf = (set: EquipmentSet): Fighters | null => {
    const fighters = plainFightersOf(set);

    return fighters && { ...fighters, opponentBoost: boost };
  };

  const fightersOf = (set: EquipmentSet): Fighters | null => {
    const fighters = toughFightersOf(set);

    return fighters && policies
      ? {
          ...fighters,
          mine: {
            ...fighters.mine,
            tactics: { ...fighters.mine.tactics, policy: policies.mine },
          },
          opponent: {
            ...fighters.opponent,
            tactics: {
              ...fighters.opponent.tactics,
              policy: policies.opponent,
            },
          },
        }
      : fighters;
  };

  const settle = async (set: EquipmentSet, settled: FightSettler) => {
    const fighters = toughFightersOf(set);

    if (!fighters) return true;

    const learned = await settled(fighters);

    if (!learned) return false;

    policies = {
      mine: learned.mine.tactics.policy,
      opponent: learned.opponent.tactics.policy,
    };

    return true;
  };

  const toughen = () => {
    if (boost >= MAX_BOOST) return false;

    boost *= BOOST_STEP;

    return true;
  };

  const confirm = async (
    worn: EquipmentSet,
    found: EquipmentSet,
    score: (set: EquipmentSet, against: FightersOf) => Promise<FightScore>,
  ): Promise<BuildVerdict> => {
    const isUnchanged = encodeEquipmentSet(found) === encodeEquipmentSet(worn);

    const confirmed = async (against: FightersOf) => {
      const [current, proposed] = await Promise.all([
        score(worn, against),
        isUnchanged ? null : score(found, against),
      ]);

      return { current, proposed: proposed ?? current };
    };

    const plain = await confirmed(plainFightersOf);
    const tough = boost > 1 ? await confirmed(toughFightersOf) : null;

    return {
      ...plain,
      sparring: tough && { boost, ...tough },
      improves:
        improves(plain.proposed, plain.current) ||
        (plain.proposed.winRate >= plain.current.winRate &&
          tough !== null &&
          improves(tough.proposed, tough.current)),
    };
  };

  return { fightersOf, settle, toughen, boost: () => boost, confirm };
};
