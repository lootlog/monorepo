import type { BattleResponseDto } from "@lootlog/client/battlelog";
import type { BattleWarrior } from "@/lib/api/battlelog-types";
import { createBattleWarrior as createBattleWarriorStats } from "@lootlog/battle-ui/lib/battle-warrior-fixture";

export const createBattleWarrior = (
  overrides: Partial<BattleWarrior> = {},
): BattleWarrior => ({
  ...createBattleWarriorStats(),
  ...overrides,
});

export const createBattle = (
  overrides: Partial<BattleResponseDto> = {},
): BattleResponseDto => ({
  id: "battle-1",
  createdAt: "2026-01-01T00:00:00.000Z",
  public: false,
  characterId: "",
  world: "fobos",
  duration: 0,
  type: "",
  winner: "",
  winningTeam: 0,
  hasFlee: false,
  unfinished: false,
  matchmaking: false,
  warriors: [],
  ...overrides,
});
