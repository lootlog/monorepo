import type { AdminGuildsSearch } from "@lootlog/schema/admin-guilds";
import { Context, Effect } from "effect";
import {
  guildChangeCommands,
  type GuildOperatorPorts,
} from "./guild-operator.changes.js";
import { guildDetailQueries } from "./guild-operator.details.js";
import { guildListQueries } from "./guild-operator.list.js";
import {
  type Database,
  GuildNotFound,
  GuildOperatorError,
  GuildSyncCooldown,
} from "./guild-operator.shared.js";

export type GuildOperatorFailure =
  | GuildNotFound
  | GuildSyncCooldown
  | GuildOperatorError;

const operation = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.mapError(effect, (cause): GuildOperatorFailure =>
    cause instanceof GuildNotFound ||
    cause instanceof GuildSyncCooldown ||
    cause instanceof GuildOperatorError
      ? cause
      : new GuildOperatorError({ cause }),
  );

export const makeGuildOperatorData = (
  database: Database,
  ports: GuildOperatorPorts,
) => {
  const list = guildListQueries(database);
  const details = guildDetailQueries(database, list);
  const changes = guildChangeCommands(database, ports);

  return {
    getOverview: operation(list.getOverview()),
    searchGuilds: (search: AdminGuildsSearch) =>
      operation(list.searchGuilds(search)),
    getGuild: (guildId: string) => operation(details.getGuild(guildId)),
    listMembers: (query: Parameters<typeof details.listMembers>[0]) =>
      operation(details.listMembers(query)),
    listUserGuilds: (discordId: string) =>
      operation(details.listUserGuilds(discordId)),
    listAudit: (limit: number, offset: number) =>
      operation(details.listAudit(limit, offset)),
    setEntitlement: (...args: Parameters<typeof changes.setEntitlement>) =>
      operation(changes.setEntitlement(...args)),
    clearVanityUrl: (...args: Parameters<typeof changes.clearVanityUrl>) =>
      operation(changes.clearVanityUrl(...args)),
    refreshDiscordSync: (
      ...args: Parameters<typeof changes.refreshDiscordSync>
    ) => operation(changes.refreshDiscordSync(...args)),
    suspend: (...args: Parameters<typeof changes.suspend>) =>
      operation(changes.suspend(...args)),
    resume: (...args: Parameters<typeof changes.resume>) =>
      operation(changes.resume(...args)),
  };
};

export class GuildOperatorData extends Context.Service<
  GuildOperatorData,
  ReturnType<typeof makeGuildOperatorData>
>()("@lootlog/api/guilds/GuildOperatorData") {}
