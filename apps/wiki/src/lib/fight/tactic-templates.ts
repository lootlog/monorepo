import { NORMAL_ATTACK } from "@lootlog/domain/battle-mastery";
import type {
  TacticConditionGroup,
  TacticRule,
} from "@lootlog/domain/battle-tactics";
import type { ActiveSkill } from "@/lib/fight/fight-skills";
import {
  fullComboOf,
  hasTacticRole,
  type TacticRole,
} from "@/lib/fight/fight-tactics";

const DEFAULT_FULL_COMBO = 3;

type TacticTemplate = {
  readonly key: string;
  readonly role: TacticRole | null;
  readonly fallback: number | null;
  readonly groups: (skill: ActiveSkill | undefined) => TacticConditionGroup[];
};

const TEMPLATES: readonly TacticTemplate[] = [
  {
    key: "heal",
    role: "heal",
    fallback: null,
    groups: () => [[{ kind: "ownHp", below: true, percent: 50 }]],
  },
  {
    key: "rescue",
    role: "heal",
    fallback: null,
    groups: () => [
      [{ kind: "ownHp", below: true, percent: 30 }],
      [{ kind: "ownDamageOverTime", active: true }],
    ],
  },
  {
    key: "finisher",
    role: "finisher",
    fallback: null,
    groups: (skill) => [
      [
        {
          kind: "combo",
          atLeast: (skill && fullComboOf(skill)) ?? DEFAULT_FULL_COMBO,
        },
      ],
    ],
  },
  {
    key: "buff",
    role: "buff",
    fallback: null,
    groups: () => [[{ kind: "skillBuff", active: false }]],
  },
  {
    key: "debuff",
    role: "debuff",
    fallback: null,
    groups: () => [[{ kind: "skillDebuff", active: false }]],
  },
  {
    key: "opener",
    role: null,
    fallback: NORMAL_ATTACK,
    groups: () => [[{ kind: "ownTurn", atMost: 1 }]],
  },
  {
    key: "execute",
    role: "strike",
    fallback: NORMAL_ATTACK,
    groups: () => [[{ kind: "enemyHp", below: true, percent: 30 }]],
  },
];

export type ResolvedTacticTemplate = {
  readonly key: string;
  readonly rule: TacticRule;
};

export const tacticTemplatesFor = (
  actives: readonly ActiveSkill[],
): ResolvedTacticTemplate[] =>
  TEMPLATES.flatMap(({ key, role, fallback, groups }) => {
    const skill =
      role === null
        ? actives[0]
        : actives.find((active) => hasTacticRole(active, role));

    const action = skill?.id ?? fallback;

    return action === null
      ? []
      : [{ key, rule: { action, groups: groups(skill) } }];
  });
