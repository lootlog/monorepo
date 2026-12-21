import { Effect, Schema } from "effect";
import { gte, type SQLWrapper } from "drizzle-orm";
import type {
  guildKillBucketTable,
  guildKillTotalTable,
  memberKillBucketTable,
  memberKillTotalTable,
  userKillBucketTable,
  userKillTotalTable,
} from "#src/database/drizzle/kill-statistics.schema";

export type UserKillSource =
  | typeof userKillBucketTable
  | typeof userKillTotalTable;

export type MemberKillSource =
  | typeof memberKillBucketTable
  | typeof memberKillTotalTable;

type GuildKillSource = typeof guildKillBucketTable | typeof guildKillTotalTable;

export const killPeriodCondition = (
  source: { readonly world: SQLWrapper; readonly periodStart?: SQLWrapper },
  start?: Date,
) => (start && source.periodStart ? gte(source.periodStart, start) : undefined);

export const npcFields = (
  source: GuildKillSource | MemberKillSource | UserKillSource,
) => ({
  npcId: source.npcId,
  npcName: source.npcName,
  npcType: source.npcType,
  npcLvl: source.npcLvl,
  npcProf: source.npcProf,
  npcIcon: source.npcIcon,
});

export const decodeKillAggregate = <A>(payload: Schema.Decoder<A>) => {
  const decode = Schema.decodeUnknownEffect(
    Schema.Struct({
      rows: Schema.Tuple([Schema.Struct({ payload })]),
    }),
  );

  return (result: { readonly rows: readonly unknown[] }) =>
    Effect.map(decode(result), ({ rows }) => rows[0].payload);
};
