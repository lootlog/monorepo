import { randomInt } from "node:crypto";
import { MIN_MANUAL_TIMER_NPC_ID } from "@lootlog/domain/npc-identity";

const MAX_INTEGER_COLUMN = 2_147_483_647;

export const newManualTimerNpcId = (): number =>
  randomInt(MIN_MANUAL_TIMER_NPC_ID, MAX_INTEGER_COLUMN);
