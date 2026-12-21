import type { Battle, TeamMember } from "./battle-types";

type BattleResultInput = Battle<TeamMember> & {
  unfinished: boolean;
  winner: string;
  hasFlee: boolean;
  winningTeam: number;
};

export const isBattleDraw = (
  battle: Pick<BattleResultInput, "winner" | "hasFlee">,
): boolean => battle.winner === "?" && !battle.hasFlee;

export const getBattleResult = (battle: BattleResultInput) => {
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

export const getPlayerVsPlayerBattleResult = (battle: {
  winner: string;
  hasFlee: boolean;
  userWarrior: { name: string };
}) => {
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
