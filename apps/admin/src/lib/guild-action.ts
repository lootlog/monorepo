import { SuspensionReason } from "@lootlog/schema/admin-guilds";
import { GuildEntitlementChange } from "@lootlog/schema/plans";
import { Schema } from "effect";

export const GuildAction = Schema.Union([
  Schema.Struct({
    action: Schema.Literal("plan"),
    change: GuildEntitlementChange,
  }),
  Schema.Struct({ action: Schema.Literal("clear-vanity-url") }),
  Schema.Struct({ action: Schema.Literal("refresh-discord-sync") }),
  Schema.Struct({
    action: Schema.Literal("suspend"),
    reason: SuspensionReason,
  }),
  Schema.Struct({ action: Schema.Literal("resume") }),
]);

export type GuildAction = typeof GuildAction.Type;

export const GuildActionRequest = Schema.Struct({
  guildId: Schema.NonEmptyString,
  action: GuildAction,
});
