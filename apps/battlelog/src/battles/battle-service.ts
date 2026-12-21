import type { CreateBattleInput } from "#src/battles/submission/create-battle";

export interface CreateBattleParams {
  data: CreateBattleInput;
  userId: string;
}

export interface CreateBattleResult {
  battleId: string;
}
