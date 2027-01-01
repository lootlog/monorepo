import { GuildConfigurationData } from "#src/guilds/guild-configuration-data";
import type { AccountGuildOperationError } from "#src/guilds/account-guild-data";
import { AccessRequirement } from "@lootlog/domain/access-policy";
import { DiscordGuildSyncStateResponse as DiscordGuildSyncStateCodec } from "#src/shared/schema/discord-guild-sync";
import { encodeUnknownResponse } from "#src/shared/schema/encode-response";
import { Capability } from "@lootlog/schema/permissions";
import {
  DiscordGuildSyncStateResponse as DiscordGuildSyncStateSchema,
  GuildCapabilitiesResponse,
  ManageableGuildsResponse,
  GuildWorldsResponse,
  type UpdateGuildAnnouncementRequest,
  type UpdateGuildConfigRequest,
} from "#src/contracts/guilds/schemas";
import { GuildAnnouncementData } from "#src/guilds/guild-announcement-data";
import { GuildSummary } from "#src/contracts/shared";
import {
  decode,
  identity,
  data,
  authorizeGuild,
  toAccountGuildHttpResponse,
} from "../../access/account-guild.access.js";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { LootlogApi } from "../../lootlog-api.js";

const guildConfigurationData = <A>(
  operation: (
    service: GuildConfigurationData["Service"],
  ) => Effect.Effect<A, AccountGuildOperationError>,
) => Effect.flatMap(GuildConfigurationData, operation);

const manageableCurrentGuildList = Effect.fn("manageableCurrentGuildList")(
  function* () {
    const current = yield* identity;

    const value = yield* data((service) =>
      service.getManageableUserGuilds(current),
    );

    return yield* decode(ManageableGuildsResponse, value);
  },
);

const guildRead = Effect.fn("guildRead")(function* (guildId: string) {
  const authorized = yield* authorizeGuild(guildId, [
    Capability.LOOTLOG_ACCESS,
  ]);

  const value = yield* guildConfigurationData((service) =>
    service.getGuildById(authorized.guildId),
  );

  return yield* decode(GuildSummary, value);
});

export const updateGuildConfiguration = Effect.fn("updateGuildConfig")(
  function* (guildId: string, payload: UpdateGuildConfigRequest) {
    const authorized = yield* authorizeGuild(
      guildId,
      AccessRequirement.ADMINISTER,
    );

    const value = yield* guildConfigurationData((service) =>
      service.updateGuildConfig(authorized.guildId, payload),
    );

    return yield* decode(GuildSummary, value);
  },
);

const guildWorlds = Effect.fn("getWorldsByGuildId")(function* (
  guildId: string,
) {
  const authorized = yield* authorizeGuild(guildId, [
    Capability.LOOTLOG_ACCESS,
  ]);

  const value = yield* guildConfigurationData((service) =>
    service.getWorldsByGuildId(authorized.guildId),
  );

  return yield* decode(GuildWorldsResponse, value);
});

export const guildPermissions = Effect.fn("guildPermissions")(function* (
  guildId: string,
) {
  const authorized = yield* authorizeGuild(guildId, [
    Capability.LOOTLOG_ACCESS,
  ]);

  return yield* decode(GuildCapabilitiesResponse, authorized.permissions);
});

const guildDiscordSync = Effect.fn("guildDiscordSync")(function* (
  guildId: string,
  refresh: boolean,
) {
  const authorized = yield* authorizeGuild(
    guildId,
    AccessRequirement.ADMINISTER,
  );

  const value = yield* data((service) =>
    refresh
      ? service.refreshGuildDiscordSync(authorized.guildId)
      : service.getGuildDiscordSyncStatus(authorized.guildId),
  );

  const encoded = encodeUnknownResponse(DiscordGuildSyncStateCodec, value);

  return yield* decode(DiscordGuildSyncStateSchema, encoded);
});

const announcementData = <A>(
  operation: (
    service: GuildAnnouncementData["Service"],
  ) => Effect.Effect<A, AccountGuildOperationError>,
) => Effect.flatMap(GuildAnnouncementData, operation);

export const getGuildAnnouncements = (guildIds: ReadonlyArray<string>) =>
  announcementData((service) => service.getMany(guildIds));

const guildAnnouncement = Effect.fn("guildAnnouncement")(function* (
  guildId: string,
) {
  const authorized = yield* authorizeGuild(guildId, [
    Capability.LOOTLOG_ACCESS,
  ]);

  return yield* announcementData((service) => service.get(authorized.guildId));
});

const updateGuildAnnouncement = Effect.fn("updateGuildAnnouncement")(function* (
  guildId: string,
  payload: UpdateGuildAnnouncementRequest,
) {
  const authorized = yield* authorizeGuild(
    guildId,
    AccessRequirement.ADMINISTER,
  );

  const current = yield* identity;

  return yield* announcementData((service) =>
    service.set({
      guildId: authorized.guildId,
      text: payload.text,
      enabled: payload.enabled,
      userId: current.userId,
    }),
  );
});

export const GuildsHandlers = HttpApiBuilder.group(
  LootlogApi,
  "guilds",
  (handlers) =>
    handlers
      .handle("getManageableUserGuilds", () =>
        toAccountGuildHttpResponse(manageableCurrentGuildList()),
      )
      .handle("getGuildById", ({ params }) =>
        toAccountGuildHttpResponse(
          guildRead(params.guildId).pipe(
            Effect.withSpan("getGuildById", {
              attributes: { operationId: "getGuildById" },
            }),
          ),
        ),
      )
      .handle("updateGuildConfig", ({ params, payload }) =>
        toAccountGuildHttpResponse(
          updateGuildConfiguration(params.guildId, payload),
        ),
      )
      .handle("getWorldsByGuildId", ({ params }) =>
        toAccountGuildHttpResponse(guildWorlds(params.guildId)),
      )
      .handle("getGuildPermissions", ({ params }) =>
        toAccountGuildHttpResponse(guildPermissions(params.guildId)),
      )
      .handle("getGuildDiscordSyncStatus", ({ params }) =>
        toAccountGuildHttpResponse(guildDiscordSync(params.guildId, false)),
      )
      .handle("refreshGuildDiscordSync", ({ params }) =>
        toAccountGuildHttpResponse(guildDiscordSync(params.guildId, true)),
      )
      .handle("getGuildAnnouncement", ({ params }) =>
        toAccountGuildHttpResponse(guildAnnouncement(params.guildId)),
      )
      .handle("updateGuildAnnouncement", ({ params, payload }) =>
        toAccountGuildHttpResponse(
          updateGuildAnnouncement(params.guildId, payload),
        ),
      ),
);
