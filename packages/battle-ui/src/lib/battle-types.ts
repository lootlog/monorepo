import type { ParsedMove } from "@lootlog/battle-processor/battle-log";
import type { Warrior } from "@lootlog/battle-processor/warrior";

export type BattleWarrior = Warrior;

export type RawBattleParsedEvent = ParsedMove;

export type TeamMember = Pick<BattleWarrior, "originalId" | "team">;

export type Battle<TWarrior extends TeamMember = BattleWarrior> = {
  readonly characterId: string;
  readonly warriors: TWarrior[];
};

export type RawBattle = {
  readonly characterId: string;
  readonly events: RawBattleParsedEvent[];
};
