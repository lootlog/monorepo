import * as Schema from "effect/Schema";

export type RefreshStatsCardResponse = typeof RefreshStatsCardResponse.Type;

export const RefreshStatsCardResponse = Schema.Struct({
  nextRefreshAt: Schema.String,
}).annotate({ identifier: "RefreshStatsCardResponseDto" });

export const StatsCardGuildPath = Schema.Struct({
  guildId: Schema.String,
});
