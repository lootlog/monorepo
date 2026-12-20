import { getBattleTeamPresentation } from "@lootlog/battle-ui/lib/battle-team-presentation";
import type { Battle, BattleWarrior } from "@/lib/api/battlelog-types";

export const getBattleTeams = (battle: Battle) => {
  const { leftTeam, rightTeam, userWarrior } =
    getBattleTeamPresentation<BattleWarrior>(battle);

  const duel =
    battle.type === "1v1" &&
    leftTeam.length === 1 &&
    rightTeam.length === 1 &&
    battle.warriors.length === 2
      ? { left: leftTeam[0], right: rightTeam[0] }
      : undefined;

  return { leftTeam, rightTeam, userWarrior, duel };
};

export const formatBattleTeamNames = (team: BattleWarrior[]) => {
  if (team.length === 0) {
    return "";
  }

  return team.map((warrior) => warrior.name).join(", ");
};
