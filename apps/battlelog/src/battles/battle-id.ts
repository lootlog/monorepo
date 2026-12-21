import { Schema } from "effect";

export const BattleId = Schema.String.check(Schema.isUUID(7));

export const isBattleId = Schema.is(BattleId);

export const createBattleId = (now: number) => ({
  id: Bun.randomUUIDv7("hex", now),
  createdAt: new Date(now),
});

const boundaryId = (time: Date, tail: string) => {
  const prefix = time.getTime().toString(16).padStart(12, "0");

  return `${prefix.slice(0, 8)}-${prefix.slice(8)}-${tail}`;
};

export const firstBattleIdAt = (time: Date) =>
  boundaryId(time, "7000-8000-000000000000");

export const lastBattleIdAt = (time: Date) =>
  boundaryId(time, "7fff-bfff-ffffffffffff");
