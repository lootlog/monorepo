import type { LegendaryTotalWarrior } from "@lootlog/battle-processor/warrior";
import type { Battle, BattleWarrior } from "./battle-types";
import { getBattleTeamPresentation } from "./battle-team-presentation";

export const BATTLE_SUMMARY_METRICS = [
  "damageDealt",
  "healing",
  "criticalHits",
  "avoidedAttacks",
] as const;

type BattleSummaryMetric = (typeof BATTLE_SUMMARY_METRICS)[number];

const LEGENDARY_ACTIVATIONS = [
  "legbonCurse",
  "legbonVerycrit",
  "legbonHolytouch",
  "legbonAnguish",
  "legbonGlare",
  "legbonCleanse",
  "legbonLastheal",
] as const satisfies readonly (keyof LegendaryTotalWarrior)[];

const BATTLE_DAMAGE_SEGMENTS = [
  "meleeDamage",
  "distanceDamage",
  "auxiliaryDamage",
  "fireDamage",
  "frostDamage",
  "lightningDamage",
  "trueDamageDealt",
] as const;

type BattleDamageSegment = (typeof BATTLE_DAMAGE_SEGMENTS)[number];

export type BattleSegmentValue<TKey extends string> = {
  key: TKey;
  value: number;
  share: number;
};

export type BattleTeamSummary = {
  metrics: Record<BattleSummaryMetric, number>;
  damageSegments: BattleSegmentValue<BattleDamageSegment>[];
};

const METRIC_VALUE: Record<
  BattleSummaryMetric,
  (warrior: BattleWarrior) => number
> = {
  damageDealt: (warrior) => warrior.damageDealt,
  healing: (warrior) => warrior.activeHealing + warrior.passiveHealing,
  criticalHits: (warrior) => warrior.criticalHits,
  avoidedAttacks: (warrior) => warrior.evasions + warrior.blocks,
};

const teamTotal = (
  team: BattleWarrior[],
  key: BattleDamageSegment | keyof LegendaryTotalWarrior,
) => team.reduce((sum, warrior) => sum + warrior[key], 0);

const getDamageSegments = (team: BattleWarrior[]) => {
  const values = BATTLE_DAMAGE_SEGMENTS.map((key) => ({
    key,
    value: teamTotal(team, key),
  }));

  const total = values.reduce((sum, segment) => sum + segment.value, 0);

  return values.flatMap((segment) =>
    segment.value > 0 ? [{ ...segment, share: segment.value / total }] : [],
  );
};

const getMetricTotal = (team: BattleWarrior[], metric: BattleSummaryMetric) =>
  team.reduce((sum, warrior) => sum + METRIC_VALUE[metric](warrior), 0);

export const getBattleMetrics = (
  team: BattleWarrior[],
): BattleTeamSummary["metrics"] => ({
  damageDealt: getMetricTotal(team, "damageDealt"),
  healing: getMetricTotal(team, "healing"),
  criticalHits: getMetricTotal(team, "criticalHits"),
  avoidedAttacks: getMetricTotal(team, "avoidedAttacks"),
});

const getTeamSummary = (team: BattleWarrior[]): BattleTeamSummary => ({
  metrics: getBattleMetrics(team),
  damageSegments: getDamageSegments(team),
});

export const getBattleTeamSummaries = (battle: Battle) => {
  const { leftTeam, rightTeam, userWarrior } =
    getBattleTeamPresentation(battle);

  return {
    leftTeam,
    rightTeam,
    userWarrior,
    legendary: LEGENDARY_ACTIVATIONS.flatMap((key) => {
      const friendly = teamTotal(leftTeam, key);
      const enemy = teamTotal(rightTeam, key);

      return friendly > 0 || enemy > 0 ? [{ key, friendly, enemy }] : [];
    }),
    friendly: getTeamSummary(leftTeam),
    enemy: getTeamSummary(rightTeam),
  };
};
