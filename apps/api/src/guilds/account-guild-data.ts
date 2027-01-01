import type { makeAccessibleGuilds } from "./accessible-guilds.data-layer.js";
import type { makeCurrentUserGuilds } from "./current-user-guilds.data-layer.js";
import type { makeManageableGuilds } from "./manageable-guilds.data-layer.js";
import type { makeGuildDiscordSyncData } from "./guild-discord-sync.data-layer.js";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Context, Effect, Schema } from "effect";
import type { UpdateUserPreferencesRequest } from "#src/contracts/users/schemas";
import type { UserPreferences } from "@lootlog/schema/user-preferences";
import type { UserLimits } from "@lootlog/schema/plans";

export type AuthenticatedIdentity = {
  readonly userId: string;
  readonly discordId: string;
};

export class AccountGuildOperationError extends TaggedErrorClass<
  AccountGuildOperationError,
  { readonly brand: unique symbol }
>()("AccountGuildOperationError", { cause: Schema.Defect() }) {}

export const accountGuildOperation = Effect.mapError(
  (cause: unknown) => new AccountGuildOperationError({ cause }),
);

type DataEffect<A> = Effect.Effect<A, AccountGuildOperationError>;

type GuildDiscordSync = ReturnType<typeof makeGuildDiscordSyncData>;

export class AccountGuildData extends Context.Service<
  AccountGuildData,
  {
    readonly deleteAccount: (
      identity: AuthenticatedIdentity,
    ) => DataEffect<void>;
    readonly getUserPreferences: (
      userId: string,
    ) => DataEffect<UserPreferences>;
    readonly getUserLimits: (userId: string) => DataEffect<UserLimits>;
    readonly userOwnsTheme: (
      userId: string,
      themeId: string,
    ) => Effect.Effect<boolean, AccountGuildOperationError>;
    readonly updateUserPreferences: (
      userId: string,
      payload: UpdateUserPreferencesRequest,
    ) => DataEffect<UserPreferences>;
    readonly getCurrentUserGuilds: ReturnType<typeof makeCurrentUserGuilds>;
    readonly getCurrentUserAccessibleGuilds: ReturnType<
      typeof makeAccessibleGuilds
    >;
    readonly getManageableUserGuilds: ReturnType<typeof makeManageableGuilds>;
    readonly getGuildDiscordSyncStatus: GuildDiscordSync["getGuildDiscordSyncStatus"];
    readonly refreshGuildDiscordSync: GuildDiscordSync["refreshGuildDiscordSync"];
  }
>()("@lootlog/api/http-api/account-guild/data") {}
