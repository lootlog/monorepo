import { regressionProbability } from "@/lib/fight/paired-probability";
import {
  encodeEquipmentSet,
  type EquipmentSet,
} from "@lootlog/domain/equipment-set";
import { scoreLead, type FightScore } from "@/lib/fight/fight-run";
import { CONFIDENCE_Z } from "@/lib/fight/fight-summary";
import type { BuildVerdict } from "./build-sparring";

export type BuildImpact = {
  readonly part: "equipment" | "skills" | "strategy";
  readonly before: number;
  readonly after: number;
  readonly gained: number;
  readonly lost: number;
  readonly withinNoise: boolean;
};

export const measureBuildChanges = async (
  worn: EquipmentSet,
  found: EquipmentSet,
  verdict: BuildVerdict,
  score: (set: EquipmentSet) => Promise<FightScore>,
) => {
  const equipped = { ...worn, items: found.items, upgrades: found.upgrades };
  const skilled = { ...equipped, skills: found.skills };

  const stages = [
    { part: "equipment", set: equipped },
    { part: "skills", set: skilled },
    { part: "strategy", set: found },
  ] as const;

  const impacts: BuildImpact[] = [];
  let previous = encodeEquipmentSet(worn);
  let before = verdict.current;
  const finalKey = encodeEquipmentSet(found);

  for (const { part, set } of stages) {
    const key = encodeEquipmentSet(set);

    if (key === previous) continue;
    const after = key === finalKey ? verdict.proposed : await score(set);
    let gained = 0;
    let lost = 0;

    for (const [i, outcome] of after.outcomes.entries()) {
      const wasWin = (before.outcomes[i] ?? 0) > 0.5;

      if (outcome > 0.5 && !wasWin) gained++;

      if (outcome < 0.5 && wasWin) lost++;
    }

    impacts.push({
      part,
      before: before.winRate,
      after: after.winRate,
      gained,
      lost,
      withinNoise: Math.abs(scoreLead(after, before)) < CONFIDENCE_Z,
    });
    previous = key;
    before = after;
  }

  return impacts;
};

export const diagnoseImpacts = (impacts: readonly BuildImpact[]) => {
  const supported = impacts
    .filter(
      ({ gained, lost, withinNoise }) =>
        !withinNoise &&
        2 *
          regressionProbability(
            Math.max(gained, lost),
            Math.min(gained, lost),
          ) *
          impacts.length <
          0.05,
    )
    .sort((a, b) => Math.abs(b.gained - b.lost) - Math.abs(a.gained - a.lost));

  return {
    gain: supported.find((change) => change.gained > change.lost),
    risk: supported.find((change) => change.lost > change.gained),
  };
};
