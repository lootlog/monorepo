import type { ActiveSkill, AiPolicy } from "./fight-skills";
import type { Combatant } from "./fight-state";
import {
  openingAttacks,
  DEFAULT_AI_POLICY,
  hasTacticRole,
} from "./fight-tactics";

export const OPPONENT_STYLES = [
  "aggressive",
  "defensive",
  "conserve",
  "control",
] as const;

export type OpponentStyle = (typeof OPPONENT_STYLES)[number];

const controlling = (skill: ActiveSkill) =>
  skill.effects.has("stun") || hasTacticRole(skill, "debuff");

const stylePolicy = (rival: Combatant, style: OpponentStyle): AiPolicy => {
  const base = rival.tactics.startingPolicy ?? DEFAULT_AI_POLICY;

  const available = rival.tactics.actives.filter(
    (skill) => !base.idle.has(skill.id),
  );

  const attacks = openingAttacks(available);

  const first = attacks[0];
  const pressure = first ? { early: first.id, late: first.id } : undefined;

  switch (style) {
    case "aggressive":
      return {
        ...base,
        healBelow: 25,
        restoreBelow: 10,
        opener: first?.id,
        pressure,
        pressBelow: 35,
      };
    case "defensive": {
      const guard = available.find((skill) =>
        skill.effects.has("immunity_to_dmg"),
      );

      return {
        ...base,
        healBelow: 80,
        restoreBelow: 45,
        opener: guard?.id,
      };
    }

    case "conserve": {
      const cheapest = attacks.reduce<ActiveSkill | undefined>(
        (best, skill) => (!best || skill.cost < best.cost ? skill : best),
        undefined,
      );

      const idle = new Set(base.idle);

      if (cheapest)
        for (const attack of attacks)
          if (
            attack.resource === cheapest.resource &&
            attack.cost > cheapest.cost
          )
            idle.add(attack.id);

      return { ...base, idle, restoreBelow: 65, opener: cheapest?.id };
    }

    case "control": {
      const skills = available.filter(controlling);

      const opener =
        skills.find((skill) => skill.effects.has("stun")) ?? skills[0];

      const weights = new Map(base.weights);

      for (const skill of skills) weights.set(skill.id, 5);

      return { ...base, opener: opener?.id, weights };
    }
  }
};

export const practiceStyle = (
  rival: Combatant,
  style: OpponentStyle,
): Combatant => ({
  ...rival,
  tactics: {
    ...rival.tactics,
    aiDepth: "fast",
    fallback: "ai",
    rules: [],
    policy: stylePolicy(rival, style),
  },
});
