export type WarriorSnapshot = {
  id?: number;
  originalId: number;
  name: string;
  lvl: number;
  prof: string;
  hpp?: number | string;
  hp?: {
    cur?: unknown;
    hpp?: number | string;
    max?: unknown;
  };
  icon: string;
  team: number;
  wt?: number;
  type?: number;
};

export type W = Record<string, Partial<WarriorSnapshot>>;

export const isCompleteBattleWarrior = (
  warrior: W[string],
): warrior is WarriorSnapshot =>
  typeof warrior.icon === "string" &&
  typeof warrior.lvl === "number" &&
  typeof warrior.name === "string" &&
  typeof warrior.originalId === "number" &&
  typeof warrior.prof === "string" &&
  typeof warrior.team === "number";

export type F = {
  close?: number;
  endBattle?: number;
  m?: string[];
  mi?: unknown;
  auto?: "0" | "1";
  battleground?: string;
  current?: unknown;
  init?: "1";
  move?: unknown;
  myteam?: unknown;
  w?: W;
};
