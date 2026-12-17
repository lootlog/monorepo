import type { Battle, BattleWarrior } from "./battle-types";
import { getBattleTeamPresentation } from "./battle-team-presentation";

export const BATTLE_SUMMARY_METRICS = [
  "damageDealt",
  "healing",
  "criticalHits",
  "avoidedAttacks",
] as const;

type BattleSummaryMetric = (typeof BATTLE_SUMMARY_METRICS)[number];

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

const getSegments = <TKey extends keyof BattleWarrior & string>(
  team: BattleWarrior[],
  keys: readonly TKey[],
  getValue: (warrior: BattleWarrior, key: TKey) => number,
): BattleSegmentValue<TKey>[] => {
  const values = keys.map((key) => ({
    key,
    value: team.reduce((sum, warrior) => sum + getValue(warrior, key), 0),
  }));

  const total = values.reduce((sum, segment) => sum + segment.value, 0);

  return values.flatMap((segment) =>
    segment.value > 0 ? [{ ...segment, share: segment.value / total }] : [],
  );
};

const getMetricTotal = (team: BattleWarrior[], metric: BattleSummaryMetric) =>
  team.reduce((sum, warrior) => sum + METRIC_VALUE[metric](warrior), 0);

const getTeamSummary = (team: BattleWarrior[]): BattleTeamSummary => ({
  metrics: {
    damageDealt: getMetricTotal(team, "damageDealt"),
    healing: getMetricTotal(team, "healing"),
    criticalHits: getMetricTotal(team, "criticalHits"),
    avoidedAttacks: getMetricTotal(team, "avoidedAttacks"),
  },
  damageSegments: getSegments(
    team,
    BATTLE_DAMAGE_SEGMENTS,
    (warrior, key) => warrior[key],
  ),
});

export const getBattleTeamSummaries = (battle: Battle) => {
  const { leftTeam, rightTeam } = getBattleTeamPresentation(battle);

  return {
    friendly: getTeamSummary(leftTeam),
    enemy: getTeamSummary(rightTeam),
  };
};
