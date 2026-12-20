import { getBattleResult } from "@lootlog/battle-ui/lib/battle-result";
import {
  getBattleMetrics,
  getBattleTeamSummaries,
} from "@lootlog/battle-ui/lib/battle-team-summary";
import type { BattleResponseDto } from "@lootlog/client/battlelog";

type TeamSummary = ReturnType<typeof getBattleTeamSummaries>;

type Totals = TeamSummary["friendly"]["metrics"];

export type BattleSummary = {
  result: ReturnType<typeof getBattleResult>;
  turns: number;
  opponent: string;
  friendly: Totals;
  enemy: Totals;
  legendary: TeamSummary["legendary"];
  own: Totals | null;
  ranking: {
    name: string;
    damageDealt: number;
    friendly: boolean;
    own: boolean;
  }[];
};

export function buildBattleSummary(battle: BattleResponseDto): BattleSummary {
  const {
    friendly,
    enemy,
    leftTeam,
    rightTeam,
    legendary,
    userWarrior: hero,
  } = getBattleTeamSummaries(battle);

  const duel = battle.warriors.length === 2 && rightTeam.length === 1;

  return {
    result: getBattleResult(battle),
    turns: battle.warriors.reduce((total, warrior) => total + warrior.turns, 0),
    opponent:
      duel && rightTeam[0]
        ? rightTeam[0].name
        : `${leftTeam.length} vs ${rightTeam.length}`,
    friendly: friendly.metrics,
    enemy: enemy.metrics,
    legendary,
    own: !duel && hero ? getBattleMetrics([hero]) : null,
    ranking: duel
      ? []
      : battle.warriors
          .toSorted((a, b) => b.damageDealt - a.damageDealt)
          .map((warrior) => ({
            name: warrior.name,
            damageDealt: warrior.damageDealt,
            friendly: warrior.team === hero?.team,
            own: warrior === hero,
          })),
  };
}

export const previewSummary: BattleSummary = {
  result: "won",
  turns: 12,
  opponent: "Shadow",
  friendly: {
    damageDealt: 124530,
    healing: 12400,
    criticalHits: 6,
    avoidedAttacks: 5,
  },
  enemy: {
    damageDealt: 98210,
    healing: 4200,
    criticalHits: 3,
    avoidedAttacks: 1,
  },
  legendary: [
    { key: "legbonVerycrit", friendly: 2, enemy: 1 },
    { key: "legbonCurse", friendly: 1, enemy: 1 },
    { key: "legbonGlare", friendly: 1, enemy: 0 },
  ],
  own: null,
  ranking: [],
};
