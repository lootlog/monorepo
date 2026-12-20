import type {
  Battle,
  BattleWarrior,
  PlayerVsPlayerBattle,
} from "@/lib/api/battlelog-types";
import type { BattleResultStatusValue } from "../battle-result-status-config";

export const getBattleTeams = (battle: Battle) => {
  const attackingTeam = battle.warriors.filter((warrior) => warrior.team === 1);
  const defendingTeam = battle.warriors.filter((warrior) => warrior.team === 2);

  const userWarrior = battle.warriors.find(
    (warrior) => warrior.originalId === battle.characterId,
  );

  const leftTeam = userWarrior?.team === 1 ? attackingTeam : defendingTeam;
  const rightTeam = userWarrior?.team === 1 ? defendingTeam : attackingTeam;

  const duel =
    battle.type === "1v1" &&
    leftTeam.length === 1 &&
    rightTeam.length === 1 &&
    battle.warriors.length === 2
      ? { left: leftTeam[0], right: rightTeam[0] }
      : undefined;

  return { leftTeam, rightTeam, userWarrior, duel };
};

export const isBattleDraw = (
  battle: Pick<Battle, "winner" | "hasFlee">,
): boolean => battle.winner === "?" && !battle.hasFlee;

export const getBattleResult = (battle: Battle): BattleResultStatusValue => {
  if (battle.unfinished) {
    return "unfinished";
  }

  if (battle.hasFlee) {
    return "flee";
  }

  if (isBattleDraw(battle)) {
    return "draw";
  }

  const userWarrior = battle.warriors.find(
    (warrior) => warrior.originalId === battle.characterId,
  );

  if (battle.winningTeam === userWarrior?.team) {
    return "won";
  }

  return "lost";
};

export const getPlayerVsPlayerBattleResult = (
  battle: PlayerVsPlayerBattle,
): BattleResultStatusValue => {
  if (battle.hasFlee) {
    return "flee";
  }

  if (isBattleDraw(battle)) {
    return "draw";
  }

  if (battle.userWarrior.name === battle.winner) {
    return "won";
  }

  return "lost";
};

export const formatBattleTeamNames = (team: BattleWarrior[]) => {
  if (team.length === 0) {
    return "";
  }

  return team.map((warrior) => warrior.name).join(", ");
};
