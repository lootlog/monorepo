import { RpcForbiddenError, RpcUnavailableError } from "@lootlog/rpc/errors";
import { GatewayRpcGroup } from "@lootlog/rpc/gateway";
import { serviceRpcServer } from "@lootlog/rpc/server";
import { Capability } from "@lootlog/schema/permissions";
import { Effect, Layer } from "effect";
import { GatewayConfig } from "#src/config/gateway-config";
import { Guilds } from "#src/guilds/guild-store";
import { Presence } from "#src/realtime/presence-store";
import { hasPermission } from "#src/realtime/subscription-policy";

const GatewayRpcHandlers = GatewayRpcGroup.toLayer(
  Effect.gen(function* () {
    const guilds = yield* Guilds;
    const presence = yield* Presence;

    return GatewayRpcGroup.of({
      getOrganizationPresence: ({
        userId,
        discordId,
        organizationId: guildId,
      }) =>
        Effect.gen(function* () {
          const userGuilds = yield* guilds
            .getUserGuilds({ discordId, userId })
            .pipe(
              Effect.mapError(
                () =>
                  new RpcUnavailableError({
                    message: "Guild permissions unavailable",
                  }),
              ),
            );

          const viewer = { discordId, guilds: userGuilds };

          if (
            !hasPermission(
              viewer,
              guildId,
              Capability.LOOTLOG_ONLINE_PLAYERS_READ,
            )
          ) {
            return yield* new RpcForbiddenError({
              message: "Missing permission to read guild presence",
            });
          }

          const snapshot = yield* presence
            .snapshot(viewer, guildId, undefined)
            .pipe(
              Effect.mapError(
                () =>
                  new RpcUnavailableError({
                    message: "Presence snapshot unavailable",
                  }),
              ),
            );

          return {
            presences: snapshot.presences.map((entry) => ({
              platform: entry.platform,
              status: entry.status,
              isAfk: entry.isAfk,
              ...(entry.character && {
                character: {
                  world: entry.character.world,
                  name: entry.character.name,
                },
              }),
            })),
          };
        }),
    });
  }),
);

export const GatewayRpcServer = Layer.unwrap(
  Effect.map(GatewayConfig, ({ rpc }) =>
    serviceRpcServer({
      group: GatewayRpcGroup,
      handlers: GatewayRpcHandlers,
      callerTokens: rpc.callerTokens,
      port: rpc.port,
      spanPrefix: "gateway.rpc",
    }),
  ),
);
